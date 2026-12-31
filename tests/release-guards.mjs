// Synthetic, isolated regressions for the public release. No network accounts or secrets.
import assert from "node:assert/strict";
import https from "node:https";
import { randomBytes, randomUUID } from "node:crypto";
import { start } from "./runtime.mjs";
import { SCHEMA } from "../crm/shared/model.js";
import { seed } from "../demo/seed.mjs";

const day = "2026-12-30", site = "https://crm.example";
const key = randomBytes(32).toString("hex");
const port = 8819, { mf, db } = await start({ key, port, caller: false, empty: true });
try {
  const signin = await mf.dispatchFetch(site + "/signin", {
    method: "POST", redirect: "manual", headers: { Origin: site }, body: new URLSearchParams({ key }),
  });
  const Cookie = signin.headers.get("Set-Cookie").split(";")[0];
  const headers = { Cookie, Origin: site, "X-CRM": "1", "Content-Type": "application/json" };
  const visit = async () => { await (await mf.dispatchFetch(site + "/", { headers })).text(); };
  const load = async () => (await mf.dispatchFetch(site + "/api/load?v=" + SCHEMA, { headers })).json();
  const post = async (path, data) => {
    const body = typeof data === "string" ? data : JSON.stringify(data);
    const r = await mf.dispatchFetch(site + "/api/" + path, { method: "POST", headers, body });
    return { status: r.status, result: await r.json() };
  };
  await visit();
  const initial = await load();
  assert.equal(initial.settings.records, "made-up");
  assert.equal(initial.tables.person.length, 0);
  const note = (size) => JSON.stringify({ request: randomUUID(), day, changes: [
    { do: "add", type: "note", set: { kind: "general", body: "x".repeat(size) } },
  ] });
  // These requests must return a readable refusal, not a closed socket.
  for (let i = 0; i < 12; i++) {
    const r = await post("commit", i === 0 ? note(1).padEnd(1000001) : note(1100000));
    assert.equal(r.status, 400);
    assert.equal(r.result.code, "size");
  }
  // A client that is still sending must be able to finish before the refusal arrives. An early
  // answer only breaks the connection now and then, so check the order instead of the odds.
  const finished = await new Promise((resolve, reject) => {
    const body = Buffer.alloc(1100000, "x"), local = "https://localhost:" + port;
    let sent = false;
    const req = https.request(local + "/api/commit", {
      method: "POST", rejectUnauthorized: false, agent: false,
      headers: { ...headers, Origin: local, "Content-Length": body.length },
    }, (res) => {
      const early = !sent;
      let text = "";
      res.on("data", (part) => { text += part; });
      res.on("end", () => resolve({ early, status: res.statusCode, code: JSON.parse(text).code }));
    });
    req.on("error", reject);
    req.write(body.subarray(0, 500000));
    setTimeout(() => { sent = true; req.end(body.subarray(500000)); }, 1000);
  });
  assert.deepEqual(finished, { early: false, status: 400, code: "size" });
  assert.equal((await load()).rev, initial.rev);
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM notes").first("n"), 0);
  assert.equal((await load()).settings.records, "made-up");
  console.log("PASS twelve oversized refusals with no partial writes or mode change");
  const contact = (name) => ({ request: randomUUID(), day, changes: [
    { do: "add", type: "person", set: { name, origin: "peer", contact: "open", strength: "warm" } },
  ] });
  const entry = contact("Fable Thimble");
  const saved = await post("commit", JSON.stringify(entry).padEnd(1000000));
  assert.equal(saved.status, 200);
  assert.equal((await post("commit", entry)).result.repeated, true);
  assert.equal((await load()).settings.records, "real");
  const refuse = async () => {
    for (const made_up of [true, false]) {
      const r = await post("restore", { step: "begin", made_up });
      assert.equal(r.status, 403);
      assert.equal(r.result.code, "real");
    }
    const after = await load();
    assert.equal(after.tables.person.length, 1);
    assert.equal(after.settings.restoring, undefined);
  };
  await refuse();
  // Emulate a manual-only database from the previous candidate before and after sign-in.
  await db.prepare("UPDATE settings SET value='made-up' WHERE name='records'").run();
  await refuse();
  await visit();
  assert.equal((await load()).settings.records, "real");
  assert.equal((await post("commit", { request: randomUUID(), day, undo: saved.result.seq })).status, 200);
  assert.equal((await load()).settings.records, "real");
  console.log("PASS inclusive limit, first save, replay, two restore modes, prior manual data and undo");
} finally { await mf.dispose(); }

const sample = await start({ key, caller: false, empty: true });
try {
  const { Cookie } = await seed(sample.mf, key, day);
  const headers = { Cookie, Origin: site, "X-CRM": "1", "Content-Type": "application/json" };
  const post = async (path, data) => {
    const r = await sample.mf.dispatchFetch(site + "/api/" + path, {
      method: "POST", headers, body: JSON.stringify(data),
    });
    await r.text();
    assert.equal(r.status, 200);
  };
  await post("commit", { request: randomUUID(), day, changes: [
    { do: "add", type: "note", set: { kind: "general", body: "Sample only" } },
  ] });
  assert.equal(await sample.db.prepare("SELECT value FROM settings WHERE name='records'").first("value"), "made-up");
  await post("restore", { step: "begin", made_up: true });
  assert.equal(await sample.db.prepare("SELECT COUNT(*) AS n FROM people").first("n"), 0);
  console.log("PASS explicit samples remain resettable after edits");
} finally { await sample.mf.dispose(); }
