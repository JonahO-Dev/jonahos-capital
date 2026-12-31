// A running copy of the CRM for the regression tests, with short ways to add records.
// Everything in it is invented.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { shared, start } from "./runtime.mjs";

export const site = "https://crm.example", key = randomBytes(32).toString("hex");
export const add = (type, set, as, more) => ({ do: "add", type, set, as, ...more });
export const edit = (type, r, set) => ({ do: "edit", type, id: r.id, version: r.version, set });
let passed = 0, failed = 0;
const quiet = console.log;
export const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { failed++; process.exitCode = 1; console.error("FAIL", name, "\n  ", String(e.stack ?? e).split("\n").slice(0, 14).join("\n   ")); } };
export const report = (what) => { quiet(`${passed} ${what} checks passed${failed ? `, ${failed} FAILED` : ""}`); };

export async function world({ mf, db } = {}) {
  if (!mf) ({ mf, db } = await start({ key }));
  const signed = await mf.dispatchFetch(site + "/signin", { method: "POST", headers: { Origin: site }, body: new URLSearchParams({ key }), redirect: "manual" });
  const cookie = signed.headers.get("Set-Cookie").split(";")[0], head = { "Content-Type": "application/json", Origin: site, "X-CRM": "1", Cookie: cookie };
  const post = async (path, body) => { const r = await mf.dispatchFetch(site + "/api/" + path, { method: "POST", headers: head, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  const get = async (path) => (await mf.dispatchFetch(site + path, { headers: { Cookie: cookie } }));
  const { ORDER, SCHEMA, columns } = shared;
  const w = {
    mf, db, post, get, today: "2026-12-29",
    // One save on a given day. It fails the test if the save is refused.
    async save(changes, day = w.today) { const r = await post("commit", { request: randomUUID(), day, changes }); assert.equal(r.status, 200, JSON.stringify([r.body, changes]).slice(0, 700)); return w.names(changes, r.body.rows); },
    async refused(changes, day = w.today) { const r = await post("commit", { request: randomUUID(), day, changes }); assert.notEqual(r.status, 200, "this should have been refused: " + JSON.stringify(changes).slice(0, 400)); return r.body; },
    names(changes, rows) { const left = [...rows], out = {}; for (const c of changes) if (c.do === "add") { const i = left.findIndex((r) => r.type === c.type && r.row.version === 1); if (c.as && i >= 0) out[c.as] = left[i].row.id; if (i >= 0) left.splice(i, 1); } return out; },
    async rows() { const all = await (await get(`/api/load?v=${SCHEMA}`)).json(); return Object.fromEntries(ORDER.map((t) => [t, (all.tables[t] ?? []).map((l) => Object.fromEntries(columns(t).map((c, i) => [c, l[i]])))])); },
    async book(zone) { const t = await w.rows(); return shared.book(Object.fromEntries(ORDER.map((k) => [k, t[k].filter((r) => !r.archived)])), zone); },
    async row(type, id) { return (await w.rows())[type].find((r) => r.id === id); },
    // What an assistant gets back. "call" is the private door JonahOS uses.
    async call(tool, args, who = "claude") { const r = await (await (await mf.getWorker("caller")).fetch("https://x/", { method: "POST", body: JSON.stringify([tool, args, who]) })).json(); return r; },
    async log(args, who) { const r = await w.call("log", { event: "stage", source: "test", ...args }, who); return r.ok ? r.data : r; },
    async wipe() { assert.equal((await post("restore", { step: "begin", made_up: true })).status, 200); assert.equal((await post("restore", { step: "finish" })).status, 200); },
    // Shorthand for the records most scenarios need.
    cycles: () => w.save([add("cycle", { name: "Summer 2028", kind: "summer", active: 1 }, "now"), add("cycle", { name: "Summer 2029", kind: "summer", active: 0 }, "next")]),
    async person(name = "Person " + randomUUID().slice(0, 8), more = {}) { return (await w.save([add("person", { name, origin: "cold_email", strength: "prospect", contact: "open", ...more }, "p")])).p; },
    async mail(person, day, more = {}) { return (await w.save([add("attempt", { person, channel: "email", step: "first", route: "cold", day, delivery: "sent", ...more }, "a")], day)).a; },
    async reply(person, attempt, day, kind = "personal") { return (await w.save([add("reply", { person, attempt, kind, day }, "r")], day)).r; },
    async chat(people, day, more = {}) { const list = [people].flat(); return (await w.save([add("meeting", { purpose: "networking", came_from: "email", day, state: "done", ...more }, "m"), ...list.map((person) => add("meeting_person", { meeting: "@m", person }))], day)).m; },
    async firm(name, more = {}) { return (await w.save([add("firm", { name, kind: "bank", ...more }, "f")])).f; },
    async role(firm, name, more = {}) { return (await w.save([add("role", { firm, name, kind: "job", eligible: "yes", ...more }, "r")])).r; },
    // An application with its steps, such as ["submitted", "2026-10-01"] or ["interview", "2026-11-01", "final"].
    async apply(role, steps = [["submitted", "2026-10-01"]]) {
      const { a } = await w.save([add("application", { role, route: "cold" }, "a"), ...steps.map(([stage, day, round, state = "done", certainty = "confirmed"]) => add("stage", { application: "@a", stage, day, round, state, certainty }, undefined, ["accepted", "declined"].includes(stage) ? { confirm: true } : {}))]);
      return a;
    },
  };
  return w;
}
