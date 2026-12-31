// The website. Every address checks the sign-in before it answers.
import { WorkerEntrypoint } from "cloudflare:workers";
import { Refusal } from "../shared/rules.js";
import { ready, sameKey, setupPage, signInPage, signedIn, start, stop } from "./auth.js";
import { call } from "./service.js";
import { connect, opens } from "./keys.js";
import { mail, mailLog } from "./mail.js";
import { sheet } from "./sheet.js";
import { SCHEMA } from "../shared/model.js";
import { backup, commit, details, everything, history, mark, prepare, prepared, preparation, proofs, recent, restore, setting, since } from "./store.js";
import { file, page } from "./files.js";
import { warm } from "./warm.js";

// Practises on invented records while the program starts, so the first real request is quicker.
await warm().catch(() => {});

// "same-origin" keeps his address out of outside links, and still lets the sign-in
// form prove where it came from. "no-referrer" would make browsers hide that.
const SAFE = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=31536000", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Robots-Tag": "noindex, nofollow",
  "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Resource-Policy": "same-origin", "Permissions-Policy": "camera=(), microphone=(), geolocation=()", "Cache-Control": "no-store",
};
const send = (body, status, type, more) => new Response(body, { status, headers: { ...SAFE, "Content-Type": type, ...more } });
const json = (value, status = 200, more) => send(typeof value === "string" ? value : JSON.stringify(value), status, "application/json; charset=utf-8", more);
const html = (view, status, more) => send(view.html, status, "text/html; charset=utf-8", { "Content-Security-Policy": view.csp, ...more });
const CODES = { conflict: 409, newer: 409, undone: 409, busy: 409, answered: 409, duplicate: 409, twin: 409, needed: 409, gone: 404, owner: 403, real: 403 };

// Counted while it arrives, so something far too large is refused before it has all been read, even
// when it does not say how long it is.
async function body(req, limit) {
  const big = () => { throw new Refusal("size", "That is too large to save at once."); };
  const length = Number(req.headers.get("Content-Length"));
  if (length > limit) {
    // Returning while a small excess is still being sent can reset the client socket.
    // Discard without parsing or saving. Never drain an arbitrarily large upload.
    if (req.body && length <= limit + 128 * 1024) {
      const reader = req.body.getReader();
      let bytes = 0;
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > length) { await reader.cancel().catch(() => {}); break; }
      }
    }
    big();
  }
  const from = req.body?.getReader(), words = new TextDecoder();
  let text = "";
  for (let got; from && !(got = await from.read()).done; ) {
    text += words.decode(got.value, { stream: true });
    if (text.length > limit) { await from.cancel().catch(() => {}); big(); }
  }
  return text + words.decode();
}

async function api(req, env, url) {
  // A page left open from before an update does not say its version, and gets the layout it knows.
  const db = env.DB, path = url.pathname.slice(5), q = url.searchParams, v = Math.min(Math.max(+q.get("v") || 1, 1), SCHEMA);
  if (req.method === "GET") {
    if (path === "load") {
      const now = await mark(db), had = (req.headers.get("If-None-Match") ?? "").replace(/^W\//, ""), [one, seq] = had.slice(1, -1).split(".");
      if (had === now) return send(null, 304, "application/json", { ETag: now });
      // A page that is already open only needs what was saved since it last looked.
      const part = q.get("part") === "1" && +seq && one === now.slice(1, -1).split(".")[0] ? await since(db, +seq, q.get("prep") === "1") : null;
      return json(part ?? (await everything(db, v)), 200, { ETag: now });
    }
    if (path === "prep") return json(await preparation(db));
    if (path === "details") return json(await details(db, q.get("id")));
    if (path === "changes") return json(await recent(db, q.get("before")));
    if (path === "proofs") return json(await proofs(db, q.get("by"), q.get("id")));
    if (path === "history") return json(await history(db, q.get("type"), q.get("id")));
    if (path === "mail") return json(await mailLog(db));
    if (path === "backup") return json(await backup(db, q.get("part"), q.get("after"), v));
    return json({ error: "Not found" }, 404);
  }
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  // Another site cannot make his browser save anything.
  if (req.headers.get("Origin") !== url.origin || req.headers.get("X-CRM") !== "1" || !req.headers.get("Content-Type")?.startsWith("application/json")) return json({ error: "Blocked" }, 403);
  let ask;
  try {
    ask = JSON.parse(await body(req, 1e6));
  } catch (e) {
    if (e instanceof Refusal) throw e;
    return json({ error: "Not readable" }, 400);
  }
  if (path === "restore") return json(await restore(db, ask));
  if ((await prepared(db)).restoring) throw new Refusal("restore", "Finish the restore first.");
  if (path === "commit") return json(await commit(db, { request: ask.request, changes: ask.changes, answer: ask.answer, undo: ask.undo, reason: ask.reason, day: ask.day, who: "website", owner: true }));
  if (path === "sheet" || path === "mail") return json((await connect(db, path, ask.off === true)) ?? { off: true });
  if (path === "settings") return json((await setting(db, ask), { saved: true }));
  return json({ error: "Not found" }, 404);
}

async function answer(req, env, url) {
  if (!ready(env)) return url.pathname === "/" ? html(setupPage(env.NAME ?? "this Worker"), 503) : json({ error: "Not set up" }, 503);
  if (url.pathname === "/signin" && req.method === "POST") {
    if (req.headers.get("Origin") !== url.origin) return json({ error: "Blocked" }, 403);
    const key = new URLSearchParams(await body(req, 2000)).get("key");
    return (await sameKey(env, key)) ? send(null, 303, "text/plain", { Location: "/", "Set-Cookie": await start(env) }) : html(signInPage(true), 401);
  }
  // The two scripts in his Google account each have a key of their own. It opens one address only.
  const door = { "/sync": ["sheet", sheet, 1e6], "/mail": ["mail", mail, 1e5] }[url.pathname];
  if (door && req.method === "POST") {
    const [kind, work, limit] = door;
    if (!(await opens(env.DB, kind, req.headers.get("Authorization")))) return json({ error: `That key is not valid. Connect the ${kind === "sheet" ? "Sheet" : "email script"} again on the website.` }, 401);
    let ask;
    try { ask = JSON.parse(await body(req, limit)); } catch (e) { if (e instanceof Refusal) throw e; return json({ error: "Not readable" }, 400); }
    return json(await work(env.DB, ask ?? {}));
  }
  if (!(await signedIn(req, env))) return url.pathname === "/" ? html(signInPage(), 401) : json({ error: "Sign in first" }, 401);
  if (url.pathname === "/signout" && req.method === "POST") {
    if (req.headers.get("Origin") !== url.origin) return json({ error: "Blocked" }, 403);
    return send(null, 303, "text/plain", { Location: "/", "Set-Cookie": stop() });
  }
  if (url.pathname === "/" && req.method === "GET") {
    const set = await prepare(env.DB), attr = (v, d) => (/^[a-z]{3,12}$/.test(v ?? "") ? v : d);
    return send(page(attr(set.theme, "navy"), attr(set.look, "auto")), 200, "text/html; charset=utf-8");
  }
  if (url.pathname.startsWith("/assets/") && req.method === "GET") {
    const found = file(url.pathname);
    return found ? send(found[0], 200, found[1], { "Cache-Control": "private, max-age=31536000, immutable" }) : json({ error: "Not found" }, 404);
  }
  return url.pathname.startsWith("/api/") ? api(req, env, url) : json({ error: "Not found" }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), began = Date.now();
    let res, code;
    try {
      res = url.protocol === "https:" ? await answer(req, env, url) : json({ error: "Use https" }, 403);
    } catch (e) {
      const known = e instanceof Refusal;
      code = known ? e.code : "error";
      if (!known) console.error(JSON.stringify({ at: "request", path: url.pathname, error: String(e?.message ?? e).slice(0, 300) }));
      res = known ? json({ error: e.message, code, ...e.more }, CODES[code] ?? 400) : json({ error: "Nothing was saved. Try again in a moment." }, 500);
    }
    console.log(JSON.stringify({ at: "request", method: req.method, path: url.pathname, status: res.status, code, ms: Date.now() - began }));
    return res;
  },
};

// The private door for JonahOS. Cloudflare only lets Workers in this account use it.
export class CrmService extends WorkerEntrypoint {
  async call(tool, args, caller) {
    try {
      if (!["claude", "chatgpt", "gemini"].includes(caller)) throw new Refusal("caller", "Unknown assistant.");
      return { ok: true, data: await call(this.env.DB, tool, args ?? {}, caller) };
    } catch (e) {
      if (e instanceof Refusal) return { ok: false, error: e.message, code: e.code };
      console.error(JSON.stringify({ at: "assistant", tool, error: String(e?.message ?? e).slice(0, 300) }));
      return { ok: false, error: "The CRM could not answer. Nothing was saved.", code: "error" };
    }
  }
}
