// Plays one situation through the real script and the real server, and says what changed.
import vm from "node:vm";
import { randomUUID } from "node:crypto";
import { add, edit, site, world } from "./world.mjs";
import { filled } from "./fake-mail.mjs";
import { shared } from "./runtime.mjs";
import { WORLDS } from "./scenes.mjs";

const { shift } = shared;
export async function theater() {
  const w = await world(), now = (await w.call("today", {})).data.as_of, out = [];
  w.today = now;
  // The real script decides whether to open the email and what to send. Only the network is replaced.
  const ctx = vm.createContext({ console: { log() {}, error() {} }, UrlFetchApp: { fetch: (url, o) => { out.push(JSON.parse(o.payload)); return { getResponseCode: () => 200, getContentText: () => '{"did":"nothing"}' }; } }, Utilities: { sleep() {} } });
  vm.runInContext(filled() + ";globalThis.X = { one_, book_ };", ctx);
  let key = null, n = 0;
  const door = async (body) => { const r = await w.mf.dispatchFetch(site + "/mail", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  const steps = async () => { const r = await w.rows(); const role = Object.fromEntries(r.role.map((x) => [x.id, x])); return { r, tag: (id) => { const a = r.application.find((x) => x.id === id); return names[a?.id] ?? "new"; }, role }; };
  let names = {};
  async function set(kind) {
    await w.wipe(); const { now: c28 } = await w.cycles(); names = {}; key = (await w.post("mail", {})).body.key;
    const firm = await w.firm("Redfern Capital"), { c } = await w.save([add("cycle", { name: "Summer 2027", kind: "summer", active: 0 }, "c")]);
    for (const [tag, name, office, requisition, cycle, more] of WORLDS[kind]) {
      const role = await w.role(firm, name, { office, requisition, cycle: cycle ? c : c28 }), day = shift(now, cycle ? -400 : -90);
      const app = names[await w.apply(role, [["submitted", day], ...(more === "interview" ? [["interview", shift(now, 6), "first", "scheduled"]] : more === "test" ? [["assessment", shift(now, -3), null, "invited"]] : more === "offer" ? [["interview", shift(now, -20), "final"], ["offer", shift(now, -10)]] : [])])] = tag;
      if (more === "test") { const id = Object.keys(names).find((k) => names[k] === app); await w.save([add("assessment", { name: "HireVue video, Redfern Capital", provider: "HireVue", state: "open", due_day: shift(now, 4) }, "t"), add("assessment_use", { assessment: "@t", application: id })]); }
    }
  }
  // Every change to a step, an application or a test, in a few words.
  const compare = (was, is) => {
    const said = [], before = (t) => Object.fromEntries(was[t].map((x) => [x.id, x])), tag = (id) => names[id] ?? "new";
    for (const s of is.stage) { const o = before("stage")[s.id]; if (!o || o.stage !== s.stage || o.state !== s.state || o.day !== s.day || o.archived !== s.archived) said.push(`${tag(s.application)} ${s.stage}`); }
    for (const a of is.application) if (!before("application")[a.id] && !is.stage.some((s) => s.application === a.id)) said.push("new application");
    for (const t of is.assessment) { const o = before("assessment")[t.id]; if (!o) said.push("test+"); else if (o.state !== t.state) said.push(`test ${t.state}`); else if (o.due_day !== t.due_day || o.due_at !== t.due_at) said.push("test due"); }
    return [...new Set(said)].sort();
  };
  async function play([name, , kind, subject, body, , more = {}]) {
    await set(kind); const was = await w.rows(), book = ctx.X.book_(JSON.parse(JSON.stringify((await door({ step: "start" })).body))), look = (await door({ step: "start" })).body.look; out.length = 0;
    const m = { key: `M-${String(++n).padStart(6, "0")}`, at: new Date(shift(now, -1) + "T15:00:00Z"), subject, folder: "Inbox", domain: more.domain ?? "redferncapital.example", text: body };
    ctx.X.one_("k", m, book, look, body === null, false);
    const got = []; for (const ask of out) { const r = await door(JSON.parse(JSON.stringify(ask))); if (r.status !== 200) throw new Error(`${name}: ${JSON.stringify(r.body)}`); got.push(r.body); }
    const is = await w.rows(), asked = is.question.filter((q) => q.state === "open" && q.kind !== "offer" && !was.question.some((o) => o.id === q.id));
    return { changes: compare(was, is), asked: asked.map((q) => q.prompt), what: got.map((g) => `${g.did}: ${g.what}`).join(" / ") };
  }
  return { play, w, close: () => w.mf.dispose() };
}

// What a careful person would say about the result.
export function judge(want, got) {
  const ways = want.split("|").map((s) => s.trim()), same = (list) => list.length === got.changes.length && list.every((x) => got.changes.includes(x)), wanted = ways.map((s) => (s.startsWith("save:") ? s.slice(5).split(",").map((x) => x.trim()) : s));
  const half = ways.includes("test+ & ask");
  if (half) return got.changes.some((x) => x !== "test+") ? "wrong save" : got.asked.length ? "right question" : got.changes.length ? "missed" : "missed";
  if (got.changes.length) return wanted.some((x) => Array.isArray(x) && same(x)) ? "right save" : "wrong save";
  if (got.asked.length) return ways.includes("ask") ? "right question" : "needless question";
  return ways.includes("none") ? "rightly ignored" : "missed";
}
export const KINDS = ["right save", "wrong save", "right question", "needless question", "missed", "rightly ignored"];
export const total = (list) => Object.fromEntries(KINDS.map((k) => [k, list.filter((x) => x === k).length]));
