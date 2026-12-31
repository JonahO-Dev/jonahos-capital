import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { ORDER, SCHEMA, SEEN, TYPES, columns } from "../crm/shared/model.js";
import { memory } from "../crm/shared/memory.js";
import { applied, book } from "../crm/shared/views.js";
import { madeUp } from "../crm/web/made-up.js";
import { files, start } from "./runtime.mjs";

const key = randomBytes(32).toString("hex"), root = "https://crm.example", day = new Date().toISOString().slice(0, 10);
let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { console.error("FAIL", name, "\n  ", e.message.split("\n").slice(0, 12).join("\n   ")); process.exitCode = 1; } };
const { mf, db } = await start({ key });
const ask = (path, options = {}) => mf.dispatchFetch(root + path, { redirect: "manual", ...options });
let cookie = "";
const good = { "Content-Type": "application/json", Origin: root, "X-CRM": "1" };
const get = async (path) => { const r = await ask("/api/" + path, { headers: { Cookie: cookie } }); return { status: r.status, body: await r.json() }; };
const post = async (path, body, headers = {}) => { const r = await ask("/api/" + path, { method: "POST", headers: { ...good, Cookie: cookie, ...headers }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const commit = (changes, more = {}) => post("commit", { request: randomUUID(), day, changes, ...more });
const call = async (tool, args, who = "claude") => (await (await mf.getWorker("caller")).fetch("https://x/", { method: "POST", body: JSON.stringify([tool, args, who]) })).json();
const load = async () => { const { body } = await get("load?v=" + SCHEMA); return Object.fromEntries(ORDER.map((t) => [t, (body.tables[t] ?? []).map((l) => Object.fromEntries(columns(t).map((c, i) => [c, l[i]])))])); };
const paths = ["/", "/api/load", "/api/changes", "/api/history?type=person&id=C0001", "/api/backup?part=records", "/api/backup?part=revisions", `/assets/${files["worker.js"].match(/\/assets\/([a-f0-9]{12})\//)[1]}/app.js`, "/assets/x/app.js", "/signout", "/anything", "/.env", "/api/", "/api/settings"];

await test("closed until the key exists", async () => {
  const { mf: bare } = await start({ caller: false });
  for (const p of paths) assert.equal((await bare.dispatchFetch(root + p)).status, 503, p);
  const page = await (await bare.dispatchFetch(root + "/")).text();
  assert.match(page, /OWNER_KEY/);
  await bare.dispose();
  const { mf: weak } = await start({ caller: false, key: "short" });
  assert.equal((await weak.dispatchFetch(root + "/")).status, 503);
  await weak.dispose();
});
await test("the first sign-in builds the database, once", async () => {
  const { mf: fresh, db: blank } = await start({ caller: false, key, empty: true }), at = (p, o) => fresh.dispatchFetch(root + p, { redirect: "manual", ...o });
  const [c] = (await at("/signin", { method: "POST", headers: { Origin: root }, body: new URLSearchParams({ key }) })).headers.get("Set-Cookie").split(";");
  assert.equal((await at("/")).status, 401); assert.equal(await blank.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'people'").first("n"), 0, "a visitor cannot trigger it");
  for (let i = 0; i < 2; i++) assert.equal((await at("/", { headers: { Cookie: c } })).status, 200);
  assert.equal(await blank.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND sql LIKE '%STRICT%'").first("n"), 47);
  assert.equal((await (await at("/api/load", { headers: { Cookie: c } })).json()).tables.person.length, 0);
  await fresh.dispose();
});
await test("signed-out browser is refused at every address", async () => {
  for (const p of paths) for (const method of ["GET", "POST", "PUT", "DELETE"]) {
    const r = await ask(p, { method, headers: { Origin: root, "X-CRM": "1", "Content-Type": "application/json" }, ...(method !== "GET" && { body: "{}" }) }), text = await r.text();
    assert.equal(r.status, 401, `${method} ${p} gave ${r.status}`);
    assert.doesNotMatch(text, /made-up|tables|json_group|import\{/);
  }
});
await test("a wrong key gets nothing", async () => {
  for (const k of ["", "x", key.slice(1), key.replace(/./, (c) => (c === "a" ? "b" : "a")), "0".repeat(64)]) {
    const r = await ask("/signin", { method: "POST", headers: { Origin: root }, body: new URLSearchParams({ key: k }) });
    assert.equal(r.status, 401);
    assert.equal(r.headers.get("Set-Cookie"), null);
  }
  const other = await ask("/signin", { method: "POST", headers: { Origin: "https://evil.example" }, body: new URLSearchParams({ key }) });
  assert.equal(other.status, 403);
});
await test("the right key signs in with a locked-down cookie", async () => {
  const r = await ask("/signin", { method: "POST", headers: { Origin: root }, body: new URLSearchParams({ key }) }), set = r.headers.get("Set-Cookie");
  assert.equal(r.status, 303);
  for (const flag of ["__Host-crm=", "HttpOnly", "Secure", "SameSite=Lax", "Path=/"]) assert.ok(set.includes(flag), flag);
  assert.ok(!set.includes(key));
  cookie = set.split(";")[0];
  assert.equal((await ask("/", { headers: { Cookie: cookie } })).status, 200);
});
await test("changed, expired and foreign cookies are refused", async () => {
  const [, until, mark] = /=(\d+)\.([a-f0-9]+)/.exec(cookie);
  const { mf: other } = await start({ caller: false, key: randomBytes(32).toString("hex") });
  assert.equal((await other.dispatchFetch(root + "/api/load", { headers: { Cookie: cookie } })).status, 401, "a new key ends old sessions");
  await other.dispose();
  for (const c of [`__Host-crm=${+until + 1}.${mark}`, `__Host-crm=${until}.${mark.slice(0, 63)}${mark[63] === "0" ? "1" : "0"}`, `__Host-crm=1000000000000.${mark}`, "__Host-crm=", "crm=1"]) assert.equal((await ask("/api/load", { headers: { Cookie: c } })).status, 401, c);
});
await test("plain http is refused, and every answer carries the safety headers", async () => {
  assert.equal((await mf.dispatchFetch("http://crm.example/")).status, 403);
  for (const p of paths) { const r = await ask(p, { headers: { Cookie: cookie } }); for (const h of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "X-Robots-Tag"]) assert.ok(r.headers.get(h), `${p} ${h}`); assert.match(r.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/); await r.arrayBuffer(); }
});
await test("another website cannot save through his browser", async () => {
  for (const h of [{ Origin: "https://evil.example" }, { Origin: "null" }, { "X-CRM": "0" }, { "Content-Type": "text/plain" }]) assert.equal((await post("commit", { request: randomUUID(), day, changes: [] }, h)).status, 403, JSON.stringify(h));
});

const seed = (await madeUp(day)).file({ made_up: true }), LOG = ["seq", "request", "at", "who", "reason", "summary", "undoes", "undone"];
const restore = async (file, stopAt = Infinity) => {
  assert.equal((await post("restore", { step: "begin", made_up: file.made_up })).status, 200);
  let n = 0;
  for (const [type, rows] of [["changes", file.changes.map((c) => LOG.map((k) => c[k] ?? null))], ...ORDER.map((t) => [t, file.tables[t]]), ["revisions", file.revisions]]) for (let i = 0; i < rows.length; i += 250) { if (++n > stopAt) return; const r = await post("restore", { step: "rows", type, rows: rows.slice(i, i + 250) }); assert.equal(r.status, 200, type + JSON.stringify(r.body)); }
  const end = await post("restore", { step: "finish" });
  assert.equal(end.status, 200, JSON.stringify(end.body));
};
const backup = async () => {
  const all = (await get("backup?part=records&v=" + SCHEMA)).body, pages = async (part) => { const rows = []; for (let after = 0; after !== null;) { const { body } = await get(`backup?part=${part}&after=${after}`); rows.push(...body.rows); after = body.rows.length ? body.next : null; } return rows; };
  return { made_up: true, format: SCHEMA, tables: all.tables, changes: (await pages("changes")).map((r) => Object.fromEntries(LOG.map((k, i) => [k, r[i]]))), revisions: await pages("revisions") };
};
const sorted = (f) => ({ tables: Object.fromEntries(ORDER.map((t) => [t, [...f.tables[t]].sort((a, b) => (a[0] < b[0] ? -1 : 1))])), changes: [...f.changes].sort((a, b) => a.seq - b.seq).map((c) => LOG.map((k) => c[k] ?? null)), revisions: [...f.revisions].map((r) => [...r.slice(0, 4), JSON.parse(r[4])]).sort((a, b) => (a.slice(0, 3).join() < b.slice(0, 3).join() ? -1 : 1)) });

await test("made-up records load and read back exactly", async () => { await restore(structuredClone(seed)); assert.deepEqual(sorted(await backup()), sorted(seed)); });
await test("a repeated request saves once", async () => {
  const body = { request: "repeat-me-000001", day, changes: [{ do: "add", type: "note", set: { kind: "general", body: "Only once", person: "C0001", day } }] };
  const a = await post("commit", body), b = await post("commit", body);
  assert.equal(a.status, 200, JSON.stringify(a.body)); assert.equal(b.body.repeated, true); assert.equal(a.body.seq, b.body.seq);
  assert.equal((await load()).note.filter((n) => n.body === "Only once").length, 1);
  const many = await Promise.all(Array.from({ length: 6 }, () => post("commit", { ...body, request: "repeat-me-000002", changes: [{ ...body.changes[0], set: { ...body.changes[0].set, body: "At the same moment" } }] })));
  assert.equal(new Set(many.map((r) => r.body.seq)).size, 1, JSON.stringify(many.map((r) => [r.status, r.body.seq, r.body.error])));
  assert.equal((await load()).note.filter((n) => n.body === "At the same moment").length, 1);
});
await test("a stale edit is refused and shows the newer version", async () => {
  const p = (await load()).person[0], edit = (title, version) => commit([{ do: "edit", type: "person", id: p.id, version, set: { title } }]);
  assert.equal((await edit("Managing Director", p.version)).status, 200);
  const late = await edit("Analyst", p.version);
  assert.equal(late.status, 409); assert.equal(late.body.code, "conflict"); assert.equal(late.body.current.title, "Managing Director");
  assert.equal((await load()).person[0].title, "Managing Director");
});
await test("two edits at the same moment: one wins, the other is told", async () => {
  for (let i = 0; i < 8; i++) {
    const p = (await load()).person[i + 3], both = await Promise.all(["A", "B", "C"].map((t) => commit([{ do: "edit", type: "person", id: p.id, version: p.version, set: { title: "Title " + t } }])));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409, 409]);
    assert.equal((await load()).person[i + 3].version, p.version + 1);
  }
});
await test("new records saved at the same moment get their own numbers", async () => {
  const all = await Promise.all(Array.from({ length: 4 }, (_, i) => commit([{ do: "add", type: "task", set: { name: "Parallel " + i, kind: "reminder", state: "open", level: "low" } }])));
  const fine = all.filter((r) => r.status === 200); assert.equal(fine.length, 4, JSON.stringify(all.map((r) => r.body)));
  assert.equal(new Set(fine.map((r) => r.body.rows[0].row.id)).size, fine.length);
  assert.equal((await load()).task.filter((t) => t.name.startsWith("Parallel")).length, fine.length);
});
await test("half a save never happens", async () => {
  const before = await load(), r = await commit([{ do: "add", type: "firm", set: { name: "Never saved" } }, { do: "add", type: "note", set: { kind: "general", body: "x", person: "C9999" } }]);
  assert.equal(r.status, 400); assert.deepEqual(await load(), before);
});
await test("undo restores the exact earlier record, once, and only while it is the latest", async () => {
  const old = (await load()).person[1], a = await commit([{ do: "edit", type: "person", id: old.id, version: old.version, set: { title: "Wrong", remember: null } }]);
  const u = await commit(undefined, { undo: a.body.seq }); assert.equal(u.status, 200, JSON.stringify(u.body));
  const now = (await load()).person[1]; for (const k of Object.keys(TYPES.person.fields)) assert.equal(now[k], old[k], k); assert.equal(now.version, old.version + 2);
  assert.equal((await commit(undefined, { undo: a.body.seq })).status, 409);
  const b = await commit([{ do: "edit", type: "person", id: old.id, version: now.version, set: { title: "One" } }]); await commit([{ do: "edit", type: "person", id: old.id, version: now.version + 1, set: { title: "Two" } }]);
  const no = await commit(undefined, { undo: b.body.seq }); assert.equal(no.status, 409); assert.equal(no.body.code, "newer");
});
await test("duplicates are refused with the record that already exists", async () => {
  const t = await load(), c = t.contact[0], a = t.application[0];
  const r = await commit([{ do: "add", type: "contact", set: { person: "C0002", kind: "email", value: c.value.toUpperCase(), status: "works" } }]); assert.equal(r.status, 409); assert.equal(r.body.id, c.id);
  assert.equal((await commit([{ do: "add", type: "application", set: { role: a.role, route: "cold" } }])).status, 409);
});
await test("status follows the dated steps and cannot be typed in", async () => {
  const t = await load(), a = t.application.find((x) => x.status === "submitted");
  assert.equal((await commit([{ do: "edit", type: "application", id: a.id, version: a.version, set: { status: "offer" } }])).status, 400);
  const r = await commit([{ do: "add", type: "stage", set: { application: a.id, stage: "rejected", day, state: "done", certainty: "confirmed" } }]); assert.equal(r.status, 200);
  assert.equal((await load()).application.find((x) => x.id === a.id).status, "rejected"); await commit(undefined, { undo: r.body.seq });
  assert.equal((await load()).application.find((x) => x.id === a.id).status, "submitted");
});
await test("accepting an offer needs his confirmation, and assistants cannot do it", async () => {
  const t = await load(), a = t.application.find((x) => x.status === "offer"), role = t.role.find((r) => r.id === a.role), firm = t.firm.find((f) => f.id === role.firm), step = { do: "add", type: "stage", set: { application: a.id, stage: "accepted", day, state: "done", certainty: "confirmed" } };
  assert.equal((await commit([step])).status, 403);
  for (const stage of ["accepted", "declined"]) { const r = await call("log", { event: "stage", firm: firm.name, role: role.name, stage }); assert.equal(r.ok, false); assert.equal(r.code, "owner"); }
  const q = t.question.find((x) => x.kind === "offer"); assert.equal((await commit([{ do: "edit", type: "question", id: q.id, version: q.version, set: { state: "dismissed" } }])).status, 403);
  const yes = await commit(undefined, { answer: { id: q.id, choice: 0 } }); assert.equal(yes.status, 200, JSON.stringify(yes.body)); const after = await load();
  assert.equal(after.question.find((x) => x.id === q.id).state, "answered"); assert.ok(after.stage.some((s) => s.stage === "accepted" && s.application === a.id));
});
await test("bad input is refused, not stored", async () => {
  const bad = [[{ do: "add", type: "person); DROP TABLE people;--", set: {} }], [{ do: "add", type: "note", set: { kind: "general", body: "x", "body) --": 1 } }], [{ do: "add", type: "__proto__", set: {} }], [{ do: "add", type: "constructor", set: {} }], [{ do: "add", type: "note", set: { kind: "general", body: "x".repeat(6001) } }], [{ do: "add", type: "task", set: { name: "x", due_day: "2027-02-30", kind: "reminder", state: "open", level: "low" } }], [{ do: "add", type: "role", set: { firm: "F0001", name: "x", kind: "job", eligible: "yes", url: "javascript:alert(1)" } }], [{ do: "delete", type: "person", id: "C0001", version: 1 }], [], null];
  for (const changes of bad) { const r = await commit(changes); assert.ok(r.status >= 400 && r.status < 500, `${JSON.stringify(changes)?.slice(0, 80)} gave ${r.status}`); }
  assert.equal((await get("history?type=people&id=C0001")).status, 400); assert.deepEqual((await get("history?type=person&id=" + encodeURIComponent("' OR 1=1 --"))).body, []);
  assert.equal((await post("commit", { request: randomUUID(), day, changes: [{ do: "add", type: "note", set: { kind: "general", body: "x".repeat(1.1e6) } }] })).body.code, "size");
  assert.equal((await db.prepare("SELECT count(*) AS n FROM people").first("n")), 34);
});
await test("history cannot be rewritten, even inside the database", async () => { await assert.rejects(db.prepare("UPDATE revisions SET body = '{}' WHERE id = 'C0001'").run(), /history cannot be rewritten/); });
await test("a load is skipped when nothing changed", async () => {
  const a = await ask("/api/load", { headers: { Cookie: cookie } }), tag = a.headers.get("ETag"); await a.arrayBuffer();
  assert.equal((await ask("/api/load", { headers: { Cookie: cookie, "If-None-Match": tag } })).status, 304); await commit([{ do: "add", type: "firm", set: { name: "Changes the tag" } }]);
  assert.equal((await ask("/api/load", { headers: { Cookie: cookie, "If-None-Match": tag } })).status, 200);
  const all = await backup(), old = (await ask("/api/load", { method: "GET", headers: { Cookie: cookie } })).headers.get("ETag"); await restore(all);
  assert.equal((await ask("/api/load", { headers: { Cookie: cookie, "If-None-Match": old } })).status, 200, "a restore with the same number of changes is still noticed");
});
await test("assistants get the same answers as the website", async () => {
  const t = await load(), b = book(Object.fromEntries(ORDER.map((k) => [k, t[k].filter((r) => !r.archived)])));
  for (const q of [{ firm: "Penhallow" }, { firm: "penhallow & co", role: "investment banking", office: "Chicago" }, { firm: "Northfold", role: "leveraged finance" }, { firm: "Nobody Capital" }, { firm: "Wexcombe", requisition: "WX-41" }]) { const [a, c, own] = [await call("applied", q, "claude"), await call("applied", q, "chatgpt"), applied(b, q)]; assert.deepEqual(a, c); assert.equal(a.data.say, own.say); }
  const [x, y] = [await call("today", {}, "claude"), await call("today", {}, "chatgpt")]; assert.deepEqual(x, y); assert.ok(x.data.priorities.length); assert.equal(x.data.records, "made-up");
  const p = await call("person", { name: "maren" }); assert.equal(p.data.name, "Maren Ashgrove"); assert.ok(p.data.notes.length); assert.equal((await call("person", { name: "zzz" })).data.found, 0);
  assert.equal((await call("today", {}, "someone")).ok, false); assert.equal((await call("drop", {})).ok, false);
});
await test("an assistant's save shows up with its name, once, and unclear ones become questions", async () => {
  const note = { event: "note", person: "Teodor Vance", text: "Prefers calls after five", day, source: "Claude chat" }, a = await call("log", note), b = await call("log", note, "chatgpt");
  assert.equal(a.data.saved, true, JSON.stringify(a)); assert.equal(b.data.already_saved, true); assert.equal((await get("changes")).body.find((c) => c.seq === a.data.change).who, "claude");
  const n = (await load()).stage.length, vague = await call("log", { event: "stage", firm: "Penhallow", role: "Investment Banking", stage: "interview", round: "first" }); assert.equal(vague.data.saved, false); assert.match(vague.data.asked, /Which Penhallow role/); assert.equal((await load()).stage.length, n);
  const q = (await load()).question.at(-1), done = await commit(undefined, { answer: { id: q.id, choice: 1 } }); assert.equal(done.status, 200, JSON.stringify(done.body)); assert.equal((await load()).stage.length, n + 1);
  const exact = await call("log", { event: "stage", firm: "Marrowstone", role: "Private Credit", stage: "submitted" }); assert.equal(exact.data.saved, true, JSON.stringify(exact)); assert.equal((await load()).application.at(-1).status, "submitted");
  assert.equal((await call("log", { event: "note", person: "Nobody Atall", text: "x" })).code, "unknown");
});
await test("backup, wipe and restore bring everything back", async () => {
  const before = await backup(); await post("restore", { step: "begin", made_up: true });
  assert.equal(await db.prepare("SELECT (SELECT count(*) FROM people) + (SELECT count(*) FROM changes) + (SELECT count(*) FROM revisions) AS n").first("n"), 0);
  assert.equal((await commit([{ do: "add", type: "firm", set: { name: "During a restore" } }])).status, 400); assert.equal((await call("today", {})).ok, false);
  await restore(structuredClone(before)); assert.deepEqual(sorted(await backup()), sorted(before));
  const r = await commit([{ do: "add", type: "firm", set: { name: "After the restore" } }]); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.seq, before.changes.length + 1);
});
await test("a damaged or unfinished restore stays locked instead of half full", async () => {
  const before = await backup(); await restore(structuredClone(before), 9); assert.equal((await commit([{ do: "add", type: "firm", set: { name: "x" } }])).status, 400);
  const broken = structuredClone(before); broken.revisions = broken.revisions.slice(5); await assert.rejects(restore(broken), /missing the history/); await restore(structuredClone(before)); assert.deepEqual(sorted(await backup()), sorted(before));
});
await test("real records can never be wiped from the website", async () => {
  await db.prepare("UPDATE settings SET value = 'real' WHERE name = 'records'").run(); const r = await post("restore", { step: "begin", made_up: true }); assert.equal(r.status, 403); assert.ok((await load()).person.length > 30);
  await db.prepare("UPDATE settings SET value = 'made-up' WHERE name = 'records'").run(); assert.equal((await post("restore", { step: "begin", made_up: false })).status, 400);
});
await test("theme and zone save, nothing else does", async () => {
  assert.equal((await post("settings", { theme: "burgundy", look: "dark", zone: "America/Los_Angeles" })).status, 200); assert.match(await (await ask("/", { headers: { Cookie: cookie } })).text(), /data-color="burgundy" data-look="dark"/);
  for (const s of [{ records: "real" }, { theme: "\"><script>" }, { zone: "x y" }, { restoring: "yes" }, {}]) assert.equal((await post("settings", s)).status, 400, JSON.stringify(s));
});
await test("the live database and the preview follow the same rules, step for step", async () => {
  await restore(structuredClone(seed)); const m = memory(seed), tally = {}; let rnd = 7; const pick = (n) => (rnd = (rnd * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 160; i++) {
    const rows = m.rows(), any = (t) => { const l = rows[t].filter((r) => !r.archived); return l[pick(l.length)]; }, p = any("person"), a = any("application"), stage = Object.keys({ submitted: 1, receipt: 1, assessment: 1, interview: 1, offer: 1, rejected: 1, withdrawn: 1 })[pick(7)];
    const options = [
      { changes: [{ do: "edit", type: "person", id: p.id, version: p.version - pick(2) || 1, set: { title: "T" + pick(5), next: pick(2) ? null : "N" + pick(9) } }] }, { changes: [{ do: "add", type: "stage", set: { application: a.id, stage, day, state: "done", certainty: "confirmed", round: stage === "interview" ? "first" : null } }] },
      { changes: [{ do: "add", type: "meeting", as: "m", set: { purpose: "networking", came_from: "other", day, state: "done" } }, { do: "add", type: "meeting_person", set: { meeting: "@m", person: p.id } }] }, { undo: 1 + pick(m.log.length) }, { changes: [{ do: pick(2) ? "archive" : "restore", type: "person", id: rows.person[pick(rows.person.length)].id, version: 1 + pick(4) }] },
      { changes: [{ do: "add", type: "contact", set: { person: p.id, kind: "email", value: `p${pick(20)}@example.com`, status: "works" } }] }, { changes: [{ do: "add", type: "reply", set: { person: p.id, kind: "personal", day } }, { do: "add", type: "note", set: { person: p.id, kind: "conversation", body: "n" + i, day } }] },
    ], body = { request: "same-rules-" + String(i).padStart(4, "0"), day, ...options[pick(options.length)] };
    const live = await post("commit", body); let mine, code; try { mine = await m.save({ ...body, who: "website", owner: true }); } catch (e) { code = e.code; } tally[code ?? "saved"] = (tally[code ?? "saved"] ?? 0) + 1;
    if (live.status === 200) { assert.ok(mine, `step ${i} saved live but the preview said ${code}`); assert.deepEqual([live.body.seq, live.body.summary], [mine.seq, mine.summary], `step ${i}`); } else assert.equal(live.body.code, code, `step ${i} ${JSON.stringify(live.body)}`);
  }
  assert.ok(tally.saved > 60 && Object.keys(tally).length >= 4, JSON.stringify(tally)); console.log("  same rules:", JSON.stringify(tally));
  const strip = (t) => Object.fromEntries(SEEN.map((k) => [k, [...t[k]].map((r) => ({ ...r, updated_at: 0 })).sort((x, y) => (x.id < y.id ? -1 : 1))])); assert.deepEqual(strip(await load()), strip(m.rows()));
});
await test("nothing private is in the files that ship", async () => { const all = Object.values(files).join("\n"); assert.doesNotMatch(all, /@(?!example\.com)[a-z0-9-]+\.(com|edu|org)\b/i); assert.doesNotMatch(all, /[a-f0-9]{64}/); });
console.log(`${passed} server checks passed`);
await mf.dispose();
process.exit();
