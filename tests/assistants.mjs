// Claude and ChatGPT connect to JonahOS the way they really do (OAuth with PKCE), and it asks the
// CRM through its private binding. LIVE=1 runs the same checks on the real JonahOS build.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { ORDER } from "../crm/shared/model.js";
import { madeUp } from "../crm/web/made-up.js";
import { start } from "./runtime.mjs";

const LIVE = !!process.env.LIVE, built = process.argv[2] ?? new URL(LIVE ? "../jonahos-live" : "../jonahos-test/dist", import.meta.url).pathname, key = randomBytes(32).toString("hex"), root = "https://jonahos-test.example", day = new Date().toISOString().slice(0, 10);
const page = "./442729319e7711d09296d5ad0c1765e370794027-desk.html";
const copy = { name: "jonahos-test", routes: ["jonahos-test.example/*"], compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"], bindings: { OWNER_KEY: key }, d1Databases: { DB: "notes" }, kvNamespaces: { OAUTH_KV: "oauth" }, serviceBindings: { CRM: { name: "jonah-crm", entrypoint: "CrmService" } },
  modules: [{ type: "ESModule", path: "index.js", contents: readFileSync(built + "/index.js", "utf8") }, { type: "Text", path: page.slice(2), contents: readFileSync(built + page.slice(1), "utf8") }] };
const { mf, db } = await start({ key, extra: [copy], caller: false });
const app = { fetch: (u, o) => mf.dispatchFetch(u, o) }, notes = await mf.getD1Database("DB", "jonahos-test");
for (const s of readFileSync(new URL("../jonahos-test/migrations/0001_memory.sql", import.meta.url), "utf8").split(";")) if (s.trim()) await notes.prepare(s).run();
// fill the CRM with made-up records
const seed = (await madeUp(day)).file({}), crm = app, site = "https://crm.example";
const signed = await crm.fetch(site + "/signin", { method: "POST", headers: { Origin: site }, body: new URLSearchParams({ key }), redirect: "manual" }), cookie = (signed.headers.get("Set-Cookie") ?? assert.fail(signed.status + (await signed.text()).slice(0, 200))).split(";")[0];
const post = async (path, body) => (await crm.fetch(site + "/api/" + path, { method: "POST", headers: { Origin: site, "X-CRM": "1", "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body) })).json();
await post("restore", { step: "begin", made_up: true });
const LOG = ["seq", "request", "at", "who", "reason", "summary", "undoes", "undone"];
for (const [type, rows] of [["changes", seed.changes.map((c) => LOG.map((k) => c[k] ?? null))], ...ORDER.map((t) => [t, seed.tables[t]]), ["revisions", seed.revisions]]) for (let i = 0; i < rows.length; i += 250) await post("restore", { step: "rows", type, rows: rows.slice(i, i + 250) });
assert.ok((await post("restore", { step: "finish" })).rev);

const ask = (path, o) => app.fetch(root + path, { redirect: "manual", ...o });
const back = { claude: "https://claude.ai/api/mcp/auth_callback", chatgpt: "https://chatgpt.com/connector_platform_oauth_redirect" };
async function connect(who, choice, ownerKey = key) {
  const reg = await (await ask("/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ redirect_uris: [back[who]], token_endpoint_auth_method: "none", client_name: who, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] }) })).json();
  const verifier = randomBytes(32).toString("base64url"), challenge = createHash("sha256").update(verifier).digest("base64url");
  const form = await ask("/authorize?" + new URLSearchParams({ response_type: "code", client_id: reg.client_id, redirect_uri: back[who], state: "s", scope: "memory", resource: root + "/mcp", code_challenge_method: "S256", code_challenge: challenge })), text = await form.text();
  assert.match(text, /Recruiting CRM<select name="crm"><option value="none">No access/); if (LIVE) assert.doesNotMatch(text, /test copy/); else assert.match(text, /test copy/);
  const res = await ask("/authorize", { method: "POST", headers: { Origin: root, Cookie: form.headers.get("Set-Cookie")?.split(";")[0] ?? "" }, body: new URLSearchParams({ handle: text.match(/name="handle" value="([^"]+)"/)[1], projects: "demo", key: ownerKey, decision: "approve", ...choice }) });
  if (res.status !== 303) return res.status;
  const code = new URL(res.headers.get("Location")).searchParams.get("code");
  const tok = await (await ask("/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: reg.client_id, redirect_uri: back[who], code_verifier: verifier, resource: root + "/mcp" }) })).json();
  assert.ok(tok.access_token, JSON.stringify(tok));
  let n = 0;
  const rpc = async (method, params) => (await (await ask("/mcp", { method: "POST", headers: { Authorization: "Bearer " + tok.access_token, "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }) })).json());
  const hello = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: who, version: "1" } });
  return { hello: hello.result, tools: (await rpc("tools/list", {})).result.tools, call: async (name, args = {}) => { const r = await rpc("tools/call", { name, arguments: args }); return r.error ? { failed: r.error.message } : { bad: !!r.result.isError, text: r.result.content[0].text, data: (() => { try { return JSON.parse(r.result.content[0].text); } catch { return null; } })() }; } };
}
let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { console.error("FAIL", name, "\n  ", e.message.split("\n").slice(0, 10).join("\n   ")); process.exitCode = 1; } };
const crmTools = (c) => c.tools.map((t) => t.name).filter((t) => t.startsWith("crm_"));

await test("a wrong owner key connects nothing", async () => assert.equal(await connect("claude", { crm: "save" }, "0".repeat(64)), 403));
await test("without the CRM permission, an assistant cannot see or call it", async () => {
  for (const choice of [{}, { crm: "none" }, { crm: "admin" }, { write: "yes" }]) { const c = await connect("claude", choice); assert.deepEqual(crmTools(c), [], JSON.stringify(choice)); for (const t of ["crm_today", "crm_applied", "crm_log"]) { const r = await c.call(t, { firm: "Penhallow" }); assert.ok(r.failed || r.bad, t); assert.doesNotMatch(JSON.stringify(r), /Penhallow &|submitted 20/); } }
});
const reader = await connect("chatgpt", { crm: "read" }), claude = await connect("claude", { crm: "practice" }), chatgpt = await connect("chatgpt", { crm: "practice" }), usual = await connect("chatgpt", { crm: "save", write: "yes" });
await test("read-only access reads and cannot save", async () => { assert.deepEqual(crmTools(reader), ["crm_today", "crm_questions", "crm_person", "crm_keep_in_touch", "crm_outreach", "crm_find", "crm_applied", "crm_prep", "crm_brief"]); for (const [t, a] of [["crm_answer", { question: "Q0001", choice: "Chicago", source: "test" }], ["crm_practice", { minutes: 5 }], ["crm_practice_log", { answers: [{ question: "VQ0001", score: 3 }], source: "test" }], ["crm_debrief", { firm: "Quillgate", record: "memory", covered: "x", source: "test" }], ["crm_prep_save", { kind: "assignment", text: "x", source: "test" }]]) { const x = await reader.call(t, a); assert.ok(x.failed || x.bad, t); } const r = await reader.call("crm_log", { event: "task", text: "x", source: "test" }); assert.ok(r.failed || r.bad); });
await test(LIVE ? "both assistants are told what belongs in the CRM and what stays in memory" : "both assistants are told this is a test copy", async () => { if (LIVE) { for (const c of [claude, chatgpt]) { assert.doesNotMatch(c.hello.instructions, /test copy/); assert.match(c.hello.instructions, /Call the crm_ tools before answering/); assert.match(c.hello.instructions, /still belong in memory/); assert.equal(c.hello.serverInfo.name, "JonahOS"); } const none = await connect("claude", { write: "yes" }); assert.doesNotMatch(none.hello.instructions, /crm_/, "without the permission nothing is mentioned"); return; } for (const c of [claude, chatgpt]) { assert.match(c.hello.instructions, /test copy/); assert.match(c.hello.instructions, /never save real notes here/); assert.equal(c.hello.serverInfo.name, "JonahOS test copy"); } });
await test("Claude and ChatGPT give the same answer to the same questions", async () => {
  for (const [tool, args] of [["crm_today", {}], ["crm_person", { name: "Maren Ashgrove" }], ["crm_applied", { firm: "Penhallow", role: "Investment Banking", office: "Chicago" }], ["crm_questions", {}], ["crm_find", { firm: "Penhallow" }], ["crm_find", { status: "submitted" }], ["crm_prep", {}], ["crm_brief", { firm: "Saltmarsh" }], ["crm_prep_find", { what: "mistakes" }], ["crm_prep_find", { what: "stories" }], ["crm_prep_find", { id: "VQ0002" }]]) { const [a, b] = [await claude.call(tool, args), await chatgpt.call(tool, args)]; assert.ok(!a.bad && a.data, JSON.stringify(a)); assert.equal(a.text, b.text); console.log("  ", tool, a.text.length, "characters"); }
  assert.match((await claude.call("crm_applied", { firm: "Penhallow", role: "Investment Banking", office: "Chicago" })).data.say, /^Yes\. Penhallow & Co\., Investment Banking Summer Analyst \(Chicago\)/);
});
await test("each assistant saves once and the history names it", async () => {
  const a = await claude.call("crm_log", { event: "note", person: "Maren Ashgrove", text: "Test note from Claude", source: "test" }), b = await chatgpt.call("crm_log", { event: "task", text: "Test task from ChatGPT", source: "test" }); assert.equal(a.data.saved, true, a.text); assert.equal(b.data.saved, true, b.text);
  assert.equal((await claude.call("crm_log", { event: "note", person: "Maren Ashgrove", text: "Test note from Claude", source: "test" })).data.already_saved, true);
  const { results } = await db.prepare("SELECT who, summary FROM changes ORDER BY seq DESC LIMIT 2").all(); assert.deepEqual(results.map((r) => r.who), ["chatgpt", "claude"]); assert.match((await claude.call("crm_person", { name: "Maren" })).text, /Test note from Claude/);
});
await test("one assistant runs the practice, the other sees the result, and nothing counts as an interview", async () => {
  const s = (await claude.call("crm_practice", { firm: "Saltmarsh", minutes: 15, format: "credit_case" })).data, steps = await db.prepare("SELECT count(*) AS n FROM stages").first("n"); assert.match(s.session, /^VS\d+$/); assert.ok(s.questions.length && s.marking.scale.length === 5); const log = { session: s.session, answers: s.questions.slice(0, 2).map((q) => ({ question: q.question, score: 3, help: "alone", marks: { technical: 3 }, note: "Clear" })), source: "test" };
  const r = await claude.call("crm_practice_log", log); assert.equal(r.data?.saved, true, r.text); assert.equal((await chatgpt.call("crm_practice_log", log)).data.already_saved, true); const seen = (await chatgpt.call("crm_prep_find", { id: s.questions[0].question })).data; assert.ok(seen.answers.some((a) => a.marks.some((m) => m.by === "Claude" && m.guide === "guide-1"))); assert.equal(await db.prepare("SELECT count(*) AS n FROM stages").first("n"), steps);
  // ChatGPT has refused connectors whose tools took more than 5,000 tokens to describe. In this kind of text a
  // token is a little over four characters, and the real JonahOS lists nine projects on eight tools.
  const nine = JSON.stringify(["demo", "core", "recruiting", "academics", "organizations", "chief-of-staff", "personal", "ventures", "jonahos"]), size = JSON.stringify(usual.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))).replaceAll('"enum":["demo"]', '"enum":' + nine).length; assert.ok(size < 19000, `the usual tools take ${size} characters`); assert.deepEqual(crmTools(usual), [...crmTools(reader), "crm_answer", "crm_log", "crm_chat", "crm_relationship"]); assert.deepEqual(crmTools(claude).slice(crmTools(usual).length), ["crm_prep_find", "crm_debrief", "crm_practice", "crm_practice_log", "crm_prep_save"]); assert.ok(claude.tools.find((t) => t.name === "crm_prep_find").annotations.readOnlyHint && !claude.tools.find((t) => t.name === "crm_debrief").annotations.readOnlyHint); console.log(`   the usual tools, with nine projects: ${size} characters`);
  const odd = await claude.call("crm_practice_log", { answers: [{ question: "VQ0001", score: 7 }], source: "test" }); assert.ok(odd.failed || odd.bad); console.log("  ", claude.tools.map((t) => t.name + " " + JSON.stringify(t).length).join(", ")); if (process.env.TOOLS) writeFileSync(process.env.TOOLS, JSON.stringify({ read: reader.tools, save: usual.tools, practice: claude.tools })); console.log("   what each assistant is told about the tools:", JSON.stringify(reader.tools).length, "characters with reading,", JSON.stringify(claude.tools).length, "with saving");
});
await test("an open question answered in one assistant is closed for the other", async () => {
  const q = (await chatgpt.call("crm_questions", {})).data, one = [...q.urgent, ...q.routine].find((x) => /Which Penhallow/.test(x.ask)); assert.deepEqual(one.choices, ["New York", "Chicago", "Neither", "Ask me later"]); const r = await claude.call("crm_answer", { question: one.id, choice: "Chicago", source: "test" }); assert.equal(r.data.saved, true, r.text); assert.match((await chatgpt.call("crm_answer", { question: one.id, choice: "New York", source: "test" })).data.say, /already answered this: Chicago/); assert.doesNotMatch((await chatgpt.call("crm_questions", {})).text, /Which Penhallow/); assert.equal((await db.prepare("SELECT who FROM changes ORDER BY seq DESC LIMIT 1").first("who")), "claude");
});
await test("an assistant cannot accept an offer, and odd input is refused", async () => {
  const r = await claude.call("crm_log", { event: "stage", firm: "Cobbleway", role: "Credit", stage: "accepted", source: "test" }); assert.ok(r.failed || r.bad); assert.ok((await claude.call("crm_log", { event: "note", person: "Maren", text: "x".repeat(3001), source: "t" })).bad ?? true); assert.ok((await claude.call("crm_person", {})).bad ?? true);
  assert.equal(await db.prepare("SELECT count(*) AS n FROM stages WHERE stage = 'accepted'").first("n"), 0);
});
await test("the memory tools still work and stay separate from the CRM", async () => { const c = await connect("claude", { write: "yes", crm: "none" }); const s = await c.call("save_memory", { project: "demo", key: "hello", body: "A made-up note", kind: "status", source: "test", expected_version: 0 }); assert.ok(!s.bad, s.text ?? s.failed); assert.match((await c.call("search_memory", { project: "demo", query: "made-up" })).text, /hello/); assert.equal(await notes.prepare("SELECT count(*) AS n FROM events").first("n"), 1); });
console.log(`${passed} assistant checks passed`);
await mf.dispose(); process.exit();
