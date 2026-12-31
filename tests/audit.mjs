// What the audit of 0.2.0 found (P13 to P17), and the wider faults behind
// each finding. Every name and number is invented.
import assert from "node:assert/strict";
import { shared } from "./runtime.mjs";
import { add, edit, report, test, world } from "./world.mjs";
const { applied, book, matchRoles, nextMessage, outreach, sequences, source } = shared;
const w = await world(), day = async () => (await w.call("today", {})).data.as_of;
const counts = (o) => [o.n, o.replied, o.met], by = (o, route) => counts(o.groups.find((g) => g.name === route) ?? { n: 0, replied: 0, met: 0 });
const out = async (more = {}) => outreach(await w.book(), { group: (_, s) => s.route, ...more });

// P13: one approach belongs to one recruiting cycle -----------------------------
await test("P13.1 a follow-up sent in the next cycle never credits last cycle's email", async () => {
  await w.wipe(); const { now: A, next: B } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2025-10-01", { cycle: A }), f = await w.mail(p, "2026-10-05", { cycle: B, step: "follow_up", follows: a }); await w.reply(p, f, "2026-10-06"); await w.chat(p, "2026-10-12", { attempt: f });
  assert.deepEqual(counts(await out({ cycle: A })), [1, 0, 0], "cycle A asked and heard nothing"); assert.deepEqual(counts(await out({ cycle: B })), [1, 1, 1], "cycle B earned both"); assert.deepEqual(counts(await out()), [2, 1, 1]);
});
await test("P13.2 the same without a saved link, and through a chain of three messages", async () => {
  await w.wipe(); const { now: A, next: B } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2025-10-01", { cycle: A }), a2 = await w.mail(p, "2025-10-10", { cycle: A, step: "follow_up", follows: a }), f = await w.mail(p, "2026-10-05", { cycle: B, step: "follow_up", follows: a2 }), g = await w.mail(p, "2026-10-12", { cycle: B, step: "follow_up", follows: f }); await w.reply(p, g, "2026-10-13");
  assert.deepEqual([counts(await out({ cycle: A })), counts(await out({ cycle: B }))], [[1, 0, 0], [1, 1, 0]]);
  const q = await w.person(); await w.mail(q, "2025-10-01", { cycle: A }); const h = await w.mail(q, "2026-10-05", { cycle: B, step: "follow_up" }); await w.reply(q, h, "2026-10-06"); assert.deepEqual([counts(await out({ cycle: A })), counts(await out({ cycle: B }))], [[2, 0, 0], [2, 2, 0]]);
});
await test("P13.3 a late reply to last cycle's own email still belongs to last cycle", async () => { await w.wipe(); const { now: A, next: B } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-02-01", { cycle: A }); await w.mail(p, "2026-10-01", { cycle: B, step: "fresh" }); await w.reply(p, a, "2026-10-04"); assert.deepEqual([counts(await out({ cycle: A })), counts(await out({ cycle: B }))], [[1, 1, 0], [1, 0, 0]]); });
await test("P13.4 a message with no cycle joins only what it was sent close to", async () => {
  await w.wipe(); const { now: A } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2025-10-01", { cycle: A }), near = await w.mail(p, "2025-10-09", { step: "follow_up", follows: a }); await w.reply(p, near, "2025-10-10"); assert.deepEqual(counts(await out({ cycle: A })), [1, 1, 0]);
  const q = await w.person(), b = await w.mail(q, "2025-10-01", { cycle: A }), far = await w.mail(q, "2026-10-05", { step: "follow_up", follows: b }); await w.reply(q, far, "2026-10-06"); const o = await out({ cycle: A }); assert.deepEqual(counts(o), [2, 1, 0], "a year later is a new approach"); assert.equal(o.unfiled, 1, "and it is listed as having no cycle");
});

// P14: where a relationship came from is never rewritten -------------------------
for (const [name, route, link] of [["1 an introduction sent as a follow-up", "introduction", false], ["2 an introduction linked to the cold email", "introduction", true], ["3 a follow-up through an existing relationship", "existing", true], ["4 the same with no link", "existing", false], ["5 a follow-up after an event", "event", true]])
  await test(`P14.${name} earns the cold email nothing`, async () => {
    await w.wipe(); const { now } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-10-01", { cycle: now }), f = await w.mail(p, "2026-10-08", { cycle: now, step: "follow_up", route, ...(link && { follows: a }) }); await w.reply(p, f, "2026-10-09"); await w.chat(p, "2026-10-14", { attempt: f, came_from: route });
    assert.deepEqual(counts(await out({ cycle: now })), [1, 0, 0]);
  });
await test("P14.6 a later message in an introduced conversation cannot turn it cold again", async () => {
  await w.wipe(); const { now } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-10-01", { cycle: now }), i = await w.mail(p, "2026-10-08", { cycle: now, step: "follow_up", route: "introduction", follows: a }), f = await w.mail(p, "2026-10-15", { cycle: now, step: "follow_up", route: "cold", follows: i }); await w.reply(p, f, "2026-10-16"); assert.deepEqual(counts(await out({ cycle: now })), [1, 0, 0]);
  const q = await w.person(); await w.mail(q, "2026-10-01", { cycle: now }); await w.mail(q, "2026-10-08", { cycle: now, step: "follow_up", route: "introduction" }); const g = await w.mail(q, "2026-10-15", { cycle: now, step: "follow_up", route: "cold" }); await w.reply(q, g, "2026-10-16"); const o = await out({ cycle: now }); assert.deepEqual(counts(o), [2, 0, 0], "with two conversations open and no link, nothing is credited"); assert.deepEqual(o.unclear, [q], "and it is listed as unclear");
});
await test("P14.7 a cold email answered before the introduction keeps its credit", async () => { await w.wipe(); const { now } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-10-01", { cycle: now }); await w.reply(p, a, "2026-10-03"); const i = await w.mail(p, "2026-10-08", { cycle: now, step: "follow_up", route: "introduction", follows: a }); await w.chat(p, "2026-10-14", { attempt: i, came_from: "introduction" }); assert.deepEqual(counts(await out({ cycle: now })), [1, 1, 0]); });
await test("P14.8 a named connection and a cold email to one person are counted apart", async () => { await w.wipe(); const { now } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-10-01", { cycle: now }), n = await w.mail(p, "2026-10-08", { cycle: now, step: "follow_up", route: "named", follows: a }); await w.reply(p, n, "2026-10-09"); const o = await out({ cycle: now }); assert.deepEqual([counts(o), by(o, "cold"), by(o, "named")], [[1, 1, 0], [1, 0, 0], [1, 1, 0]]); });
await test("P14.9 an email marked cold to someone he already knew is not cold outreach", async () => {
  await w.wipe(); const { now: A, next: B } = await w.cycles();
  const met = await w.person(), a = await w.mail(met, "2025-10-01", { cycle: A }); await w.reply(met, a, "2025-10-02"); await w.chat(met, "2025-10-09", { attempt: a }); const again = await w.mail(met, "2026-10-01", { cycle: B, step: "fresh" }); await w.reply(met, again, "2026-10-02");
  const intro = await w.person(), giver = await w.person(); await w.save([add("intro", { giver, other: intro, state: "made", day: "2026-09-01", made_day: "2026-09-02" })]); const x = await w.mail(intro, "2026-10-01", { cycle: B }); await w.reply(intro, x, "2026-10-02");
  const cold = await w.person(), c = await w.mail(cold, "2025-10-01", { cycle: A }), c2 = await w.mail(cold, "2026-10-01", { cycle: B, step: "fresh" }); await w.reply(cold, c2, "2026-10-03");
  assert.deepEqual(counts(await out({ cycle: A })), [2, 1, 1]); const o = await out({ cycle: B }); assert.deepEqual(counts(o), [1, 1, 0], "only the person who had never answered is still cold"); assert.deepEqual([...o.known].sort(), [met, intro].sort());
});
await test("P14.10 a forwarded introduction credits the first person's reply and nobody else's chat", async () => {
  await w.wipe(); const { now } = await w.cycles(), x = await w.person("Asked Example"), y = await w.person("Forwarded Example"), a = await w.mail(x, "2026-10-01", { cycle: now }); await w.reply(x, a, "2026-10-03"); const e = await w.mail(y, "2026-10-05", { cycle: now, route: "introduction" }); await w.reply(y, e, "2026-10-06");
  await w.refused([add("meeting", { purpose: "networking", came_from: "email", attempt: a, day: "2026-10-12", state: "done" }, "m"), add("meeting_person", { meeting: "@m", person: y })]); await w.refused([add("meeting", { purpose: "networking", came_from: "event", attempt: e, day: "2026-10-12", state: "done" }, "m"), add("meeting_person", { meeting: "@m", person: y })]);
  const m = await w.chat(y, "2026-10-12", { attempt: e, came_from: "email" }); assert.equal((await w.row("meeting", m)).came_from, "introduction", "an introduction that arrived by email is saved as an introduction"); assert.deepEqual(counts(await out({ cycle: now })), [1, 1, 0]);
});
await test("P14.11 the suggested origin follows the message that was answered", async () => {
  await w.wipe(); const { now } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-10-01", { cycle: now }), i = await w.mail(p, "2026-10-08", { cycle: now, step: "follow_up", route: "introduction", follows: a }); await w.reply(p, i, "2026-10-09"); const b = await w.book(); assert.deepEqual(source(b, p, "2026-10-20"), { came_from: "introduction", attempt: i });
  const q = await w.person(); await w.chat(q, "2026-10-09", { came_from: "event" }); assert.equal(nextMessage(await w.book(), q, "2026-12-01").route, "existing", "someone he has talked with is not written to cold");
});

// P15: a requisition is a code, not a number ------------------------------------
const roles = async (...list) => { await w.wipe(); const { now, next } = await w.cycles(), f = await w.firm("Fictional Partners"), ids = []; for (const { app = true, last, steps, name = "Investment Banking Summer Analyst", ...r } of list) { const id = await w.role(f, name, { cycle: last ? next : now, ...r }); ids.push({ role: id, app: app ? await w.apply(id, steps ?? [["submitted", "2026-10-01"]]) : null }); } return ids; };
const status = async (x) => (await w.row("application", x.app)).status, news = (more) => ({ firm: "Fictional Partners", stage: "rejected", day: "2026-12-20", ...more });
await test("P15.1 news about JR123 never touches R123", async () => {
  const [a] = await roles({ requisition: "R123" }), r = await w.log(news({ role: "Investment Banking", requisition: "JR123" })); assert.equal(r.saved, false); assert.ok(r.asked); assert.equal(await status(a), "submitted"); assert.equal((await w.call("applied", { firm: "Fictional Partners", requisition: "JR123" })).data.answer, "no");
});
await test("P15.2 with both saved, each is found by its own code only", async () => {
  const [a, b] = await roles({ requisition: "R123", office: "New York" }, { requisition: "JR-123", office: "Chicago" }); const found = (r) => r.records.filter((x) => x.matches).map((x) => x.role);
  assert.deepEqual(found((await w.call("applied", { firm: "Fictional Partners", requisition: "r-123" })).data), [a.role]); assert.deepEqual(found((await w.call("applied", { firm: "Fictional Partners", requisition: "Req JR 123" })).data), [b.role]);
  await w.log(news({ requisition: "JR123" })); assert.deepEqual([await status(a), await status(b)], ["submitted", "rejected"]);
});
await test("P15.3 words that only announce a number are dropped, and a bare number is asked about", async () => {
  const [a] = await roles({ requisition: "R-20455" }); const ask = async (requisition) => (await w.call("applied", { firm: "Fictional Partners", requisition })).data.answer;
  for (const same of ["R20455", "r-20455", "Req R-20455", "Requisition ID: R20455", "Job #R 20455"]) assert.equal(await ask(same), "yes", same); for (const near of ["20455", "Req 20455", "R-020455"]) assert.equal(await ask(near), "unclear", near); for (const not of ["JR20455", "PR-20455", "R204550", "R2045", "R-20456"]) assert.equal(await ask(not), "no", not);
  assert.equal((await w.log(news({ requisition: "20455" }))).saved, false); assert.equal(await status(a), "submitted");
});
await test("P15.4 one role can hold several codes, and any other code is not it", async () => { const [a] = await roles({ requisition: "R100, JR200" }); const ask = async (requisition) => (await w.call("applied", { firm: "Fictional Partners", requisition })).data.answer; assert.deepEqual([await ask("JR200"), await ask("R100"), await ask("R200"), await ask("JR100")], ["yes", "yes", "no", "no"]); assert.equal(await status(a), "submitted"); });

// P16: what is not known is not evidence -----------------------------------------
await test("P16.1 a second application with no office saved makes a Chicago rejection a question", async () => {
  const [a, b] = await roles({ office: "Chicago" }, {}), r = await w.log(news({ role: "Investment Banking", office: "Chicago" })); assert.equal(r.saved, false); assert.ok(r.asked); assert.deepEqual([await status(a), await status(b)], ["submitted", "submitted"]); assert.match(r.known, /no office is saved/); assert.equal(r.choices.length >= 3, true);
});
for (const [name, known, missing, said] of [["group", { team: "Healthcare", office: "New York" }, { office: "New York" }, { role: "Investment Banking", team: "Healthcare", office: "New York" }], ["cycle", {}, { cycle: null, office: "Chicago" }, { role: "Investment Banking", cycle: "Summer 2028" }], ["office, saved as Multiple", { office: "Chicago" }, { office: "Multiple locations" }, { role: "Investment Banking", office: "Chicago" }], ["office, saved as TBD", { office: "Chicago" }, { office: "TBD" }, { role: "Investment Banking", office: "Chicago" }]])
  await test(`P16.2 the same when the missing fact is the ${name}`, async () => { const [a, b] = await roles(known, missing), r = await w.log(news(said)); assert.equal(r.saved, false, JSON.stringify(r)); assert.deepEqual([await status(a), await status(b)], ["submitted", "submitted"]); });
await test("P16.3 the requisition number settles it whatever else is missing", async () => { const [a, b] = await roles({ office: "Chicago", requisition: "R1001" }, {}); assert.equal((await w.log(news({ role: "Investment Banking", requisition: "R1001" }))).saved, true); assert.deepEqual([await status(a), await status(b)], ["rejected", "submitted"]); });
await test("P16.4 a role he never applied to, or one from last year, does not get in the way", async () => {
  const [a] = await roles({ office: "Chicago" }, { app: false }); assert.equal((await w.log(news({ role: "Investment Banking", office: "Chicago" }))).saved, true); assert.equal(await status(a), "rejected");
  const [c, d] = await roles({ office: "Chicago" }, { last: true }); assert.equal((await w.log(news({ role: "Investment Banking", office: "Chicago" }))).saved, true); assert.deepEqual([await status(c), await status(d)], ["rejected", "submitted"]);
});
await test("P16.5 an application already turned down is not turned down again while another could be meant", async () => {
  const [a, b] = await roles({ office: "Chicago", steps: [["submitted", "2026-10-01"], ["rejected", "2026-12-01"]] }, {}), r = await w.log(news({ role: "Investment Banking", office: "Chicago" })); assert.equal(r.saved, false); assert.ok(r.asked); assert.deepEqual([await status(a), await status(b)], ["rejected", "submitted"]);
  const same = await w.log(news({ role: "Investment Banking", office: "Chicago", day: "2026-12-01" })); assert.equal(same.saved, false); assert.equal(await status(b), "submitted");
});
await test("P16.6 every other kind of news follows the same rule", async () => { for (const more of [{ stage: "interview", round: "first", day: "2026-12-20" }, { stage: "offer" }, { stage: "receipt" }, { stage: "assessment" }, { stage: "withdrawn" }, { stage: "interview", round: "first", state: "done" }]) { const [a, b] = await roles({ office: "Chicago" }, {}), before = (await w.rows()).stage.length, r = await w.log(news({ role: "Investment Banking", office: "Chicago", ...more })); assert.equal(r.saved, false, JSON.stringify([more, r])); assert.equal((await w.rows()).stage.length, before, more.stage); assert.deepEqual([await status(a), await status(b)], ["submitted", "submitted"]); } });
await test("P16.7 a sister firm with the same role is a second possibility", async () => {
  const [a] = await roles({ office: "New York" }), top = (await w.rows()).firm[0].id, sub = await w.firm("Fictional Partners Asset Management", { parent: top }), id = await w.role(sub, "Investment Banking Summer Analyst", { office: "New York", cycle: (await w.rows()).cycle[0].id }), b = { app: await w.apply(id) }; assert.equal((await w.log(news({ role: "Investment Banking", office: "New York" }))).saved, false); assert.deepEqual([await status(a), await status(b)], ["submitted", "submitted"]);
});
await test("P16.8 programs and events are never confused with the job, and can be logged too", async () => {
  const [a, b] = await roles({ office: "New York" }, { name: "Insight Summit", kind: "program" }); assert.equal((await w.log(news({ role: "Insight Summit" }))).saved, true); assert.deepEqual([await status(a), await status(b)], ["submitted", "rejected"]); const r = await w.log(news({})); assert.equal(r.saved, false, "the firm alone never says which");
});

// P17: one event, one question ---------------------------------------------------
const asked = async () => (await w.rows()).question.filter((q) => q.kind === "which_role").length;
for (const [name, first, then] of [["IB for Investment Banking", { role: "Investment Banking" }, { role: "IB" }], ["the full title", { role: "IB" }, { role: "Investment Banking Summer Analyst 2028" }], ["another word order and case", { role: "Investment Banking, Healthcare" }, { role: "healthcare IBD" }], ["the firm's other name", { role: "IB" }, { role: "IB", firm: "FICTIONAL PARTNERS LLC" }], ["fewer details", { role: "IB" }, {}], ["no date, logged the next day", { role: "IB", day: undefined }, { role: "Investment Banking", day: undefined, text: "said again" }]])
  await test(`P17.1 the same news is asked about once: ${name}`, async () => { await roles({ office: "New York" }, { office: "Chicago" }); const x = await w.log(news(first), "claude"), y = await w.log(news(then), "chatgpt"); assert.ok(x.asked); assert.equal(y.already_asked, true, JSON.stringify(y)); assert.equal(await asked(), 1); });
await test("P17.2 real differences are still asked about apart", async () => {
  for (const [first, then] of [[{ role: "IB" }, { role: "Restructuring" }], [{ role: "IB", day: "2026-12-20" }, { role: "IB", day: "2026-12-23" }], [{ role: "IB", stage: "interview", round: "first" }, { role: "IB", stage: "interview", round: "second" }], [{ role: "IB", stage: "rejected" }, { role: "IB", stage: "assessment" }]]) { await roles({ office: "New York" }, { office: "Chicago" }, { name: "Restructuring Summer Analyst", office: "New York" }, { name: "Restructuring Summer Analyst", office: "Chicago" }); await w.log(news(first)); const y = await w.log(news(then)); assert.ok(y.asked, JSON.stringify(y)); assert.notEqual(y.already_asked, true, JSON.stringify([first, then])); }
});
await test("P17.3 an answered question is not asked again in other words", async () => {
  const [a, b] = await roles({ office: "New York" }, { office: "Chicago" }); await w.log(news({ role: "Investment Banking" }), "claude"); const q = (await w.rows()).question[0], i = JSON.parse(q.choices).findIndex((c) => /Chicago/.test(c.say) && !/New York/.test(c.say)); assert.equal((await w.post("commit", { request: "answer-the-question", day: w.today, answer: { id: q.id, choice: i } })).status, 200);
  const y = await w.log(news({ role: "IB" }), "chatgpt"); assert.match(y.say, /already answered/); assert.equal(await asked(), 1); assert.deepEqual([await status(a), await status(b)], ["submitted", "rejected"]);
});
await test("P17.4 a missing detail sent later settles the first question", async () => { const [a, b] = await roles({ office: "New York" }, { office: "Chicago" }); await w.log(news({ role: "Investment Banking" })); assert.equal((await w.log(news({ role: "IB", office: "Chicago" }))).saved, true); assert.deepEqual([await status(a), await status(b)], ["submitted", "rejected"]); assert.equal((await w.rows()).question.filter((q) => q.state === "open").length, 0); });
await test("P17.5 two applications can both be meant", async () => { const [a, b] = await roles({ office: "New York" }, { office: "Chicago" }), r = await w.log(news({ role: "IB" })); const i = r.choices.findIndex((c) => /^Both/.test(c)); assert.ok(i >= 0, JSON.stringify(r.choices)); const q = (await w.rows()).question[0]; assert.equal((await w.post("commit", { request: "answer-with-both", day: w.today, answer: { id: q.id, choice: i } })).status, 200); assert.deepEqual([await status(a), await status(b)], ["rejected", "rejected"]); });

// Harder cases of my own ---------------------------------------------------------
const settle = async (find, request) => { const q = (await w.rows()).question.findLast((x) => x.state === "open"), i = JSON.parse(q.choices).findIndex((c) => find.test(c.say)); assert.ok(i >= 0, `${find}: ${q.choices}`); return w.post("commit", { request, day: w.today, answer: { id: q.id, choice: i } }); };
const steps = async (x) => (await w.rows()).stage.filter((s) => s.application === x.app && !s.archived).map((s) => [s.stage, s.round, s.state, s.day].filter(Boolean).join(" "));
await test("H1 an answer about one office never hides news about another", async () => {
  const [a, b, c] = await roles({ office: "New York" }, { office: "Chicago" }, {}); await w.log(news({ role: "IB" }), "claude"); assert.equal((await settle(/New York/, "h1-new-york")).status, 200); assert.equal(await status(a), "rejected");
  const y = await w.log(news({ role: "IB", office: "Chicago" }), "chatgpt"); assert.ok(y.asked && !y.already_asked, JSON.stringify(y)); assert.doesNotMatch(y.say, /already answered/); assert.deepEqual([await status(b), await status(c)], ["submitted", "submitted"]);
  const z = await w.log(news({ role: "Investment Banking", office: "NYC" }), "chatgpt"); assert.equal(z.saved, false); assert.equal(z.already_saved, true, "the same New York news again changes nothing: " + JSON.stringify(z)); assert.equal(await status(a), "rejected");
});
await test("H2 a step he took back is not added again, in the same words or in others", async () => {
  const [a] = await roles({ office: "New York" }), r = await w.log(news({ role: "IB", office: "New York", text: "Automated email" }), "claude"); assert.equal(r.saved, true); assert.equal((await w.post("commit", { request: "h2-take-back", day: w.today, undo: r.change })).status, 200); assert.equal(await status(a), "submitted");
  for (const [text, who] of [["Automated email", "claude"], ["Rejection from Fictional Partners", "chatgpt"]]) { const x = await w.log(news({ role: "Investment Banking", office: "NYC", text }), who); assert.equal(x.saved, false, JSON.stringify(x)); assert.match(x.say, /removed this on the website/); }
  assert.equal(await status(a), "submitted"); const later = await w.log(news({ role: "IB", office: "New York", day: "2026-12-28", text: "A second email a week later" })); assert.equal(later.saved, true, "a different day is different news");
});
await test("H3 the same for an application that was only added by mistake", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("Fictional Partners"); await w.role(f, "Credit Summer Analyst", { cycle: now, office: "New York" }); const say = { firm: "Fictional Partners", role: "Credit", stage: "submitted", day: "2026-12-10" }, r = await w.log(say); assert.equal(r.saved, true); await w.post("commit", { request: "h3-take-back", day: w.today, undo: r.change });
  assert.match((await w.log({ ...say, text: "again" }, "chatgpt")).say, /removed this/); assert.equal((await w.rows()).application.filter((x) => !x.archived).length, 0);
});
await test("H4 a canceled round is not progress, and a new date for a booked round moves it", async () => {
  const [a] = await roles({ office: "New York", steps: [["submitted", "2026-10-01"], ["interview", "2027-01-08", "first", "scheduled"]] }), at = { role: "IB", office: "New York", stage: "interview", round: "first" };
  const moved = await w.log(news({ ...at, day: "2027-01-12" })); assert.ok(moved.asked); assert.deepEqual((await steps(a)).filter((s) => /interview/.test(s)), ["interview first scheduled 2027-01-08"]); assert.equal((await settle(/new date/i, "h4-new-date")).status, 200); assert.deepEqual((await steps(a)).filter((s) => /interview/.test(s)), ["interview first scheduled 2027-01-12"]);
  const off = await w.log(news({ ...at, day: undefined, state: "canceled" })); assert.equal(off.saved, true, JSON.stringify(off)); assert.deepEqual((await steps(a)).filter((s) => /interview/.test(s)), ["interview first canceled 2027-01-12"]); const p = shared.progress(await w.book()); assert.deepEqual([p.steps.find((s) => s.code === "first").count, p.steps.find((s) => s.code === "first").ahead], [0, 0]);
  assert.equal((await w.log(news({ ...at, day: "2027-01-20" }))).saved, true, "a canceled round can be booked again"); const n = (await steps(a)).length; assert.notEqual((await w.log(news({ ...at, round: "second", day: undefined, state: "canceled" }))).saved, true, "nothing was planned to cancel"); assert.equal((await steps(a)).length, n);
});
await test("H5 a final round booked directly fills in no earlier round, and a future one cannot be done", async () => {
  const soon = shared.shift(await day(), 17), [a] = await roles({ office: "New York" }), at = { role: "IB", office: "New York", stage: "interview" }; assert.equal((await w.log(news({ ...at, round: "final", day: soon }))).saved, true); assert.deepEqual((await steps(a)).filter((s) => /interview/.test(s)), ["interview final scheduled " + soon]);
  assert.notEqual((await w.log(news({ ...at, round: "final", day: soon, state: "done" }))).saved, true); assert.deepEqual((await steps(a)).filter((s) => /interview/.test(s)), ["interview final scheduled " + soon]);
});
await test("H6 a canceled or finished interview finds the one application that had it planned", async () => {
  const [a, b] = await roles({ office: "New York", steps: [["submitted", "2026-10-01"], ["interview", "2026-12-20", "first", "scheduled"]] }, { office: "Chicago" }), r = await w.log(news({ role: "IB", stage: "interview", round: "first", day: "2026-12-20", state: "done" })); assert.equal(r.saved, true, JSON.stringify(r)); assert.ok((await steps(a)).includes("interview first done 2026-12-20")); assert.deepEqual(await steps(b), ["submitted done 2026-10-01"]);
  const other = await w.log(news({ role: "IB", stage: "interview", round: "first", day: "2026-12-21", state: "done" })); assert.notEqual(other.saved, true, "a day nobody planned is asked about"); assert.deepEqual(await steps(b), ["submitted done 2026-10-01"]);
});
await test("H7 an answer still applies after an unrelated edit, and not after a related one", async () => {
  const start = [["submitted", "2026-10-01"], ["interview", "2027-01-08", "first", "scheduled"]], ask = () => w.log(news({ role: "IB", office: "New York", stage: "interview", round: "first", day: "2027-01-12" })), row = async (x) => (await w.rows()).stage.find((s) => s.application === x.app && s.stage === "interview" && !s.archived);
  { const [a] = await roles({ office: "New York", steps: start }); await ask(); await w.save([edit("stage", await row(a), { note: "Two bankers" })]); assert.equal((await settle(/new date/i, "h7-unrelated")).status, 200); const s = await row(a); assert.deepEqual([s.day, s.note], ["2027-01-12", "Two bankers"], "both edits are kept"); }
  { const [a] = await roles({ office: "New York", steps: start }); await ask(); await w.save([edit("stage", await row(a), { day: "2027-01-10" })]); const r = await settle(/new date/i, "h7-related"); assert.equal(r.status >= 400, true); assert.equal(r.body.code, "stale"); assert.equal((await row(a)).day, "2027-01-10", "his own newer date stands"); }
});
await test("H8 'None of these' is an answer, until a new detail arrives", async () => {
  const [a, b] = await roles({ office: "New York" }, { office: "Chicago" }); await w.log(news({ role: "IB" })); assert.equal((await settle(/^None/, "h8-none-of-these")).status, 200); assert.match((await w.log(news({ role: "Investment Banking" }), "chatgpt")).say, /already answered/); assert.deepEqual([await status(a), await status(b)], ["submitted", "submitted"]);
  assert.equal((await w.log(news({ role: "IB", office: "Chicago" }))).saved, true); assert.deepEqual([await status(a), await status(b)], ["submitted", "rejected"]);
});
await test("H9 one email about two codes is asked about, with both as a choice", async () => {
  const [a, b] = await roles({ office: "New York", requisition: "R123" }, { office: "New York", requisition: "JR123" }), r = await w.log(news({ role: "IB", requisition: "R123 and JR123" })); assert.equal(r.saved, false); assert.ok(r.choices.some((c) => /^Both/.test(c)), JSON.stringify(r.choices)); assert.equal((await settle(/^Both/, "h9-both-of-them")).status, 200); assert.deepEqual([await status(a), await status(b)], ["rejected", "rejected"]);
});
await test("H10 'TBD', 'Multiple' and 'N/A' are gaps, never a match and never a contradiction", async () => {
  for (const [saved, said] of [[{ office: "Multiple" }, { office: "Chicago" }], [{ office: "TBD" }, { office: "Chicago" }], [{ office: "Various locations" }, { office: "Chicago" }], [{ office: "N/A" }, { office: "Chicago" }], [{ requisition: "TBD" }, { requisition: "R123" }], [{ requisition: "N/A" }, { requisition: "R123" }], [{ team: "Multiple groups" }, { team: "Healthcare" }]]) { const [a] = await roles(saved), r = await w.log(news({ role: "IB", ...said })); assert.equal(r.saved, false, JSON.stringify([saved, said])); assert.match(r.known, /is saved/, JSON.stringify(r)); assert.equal(await status(a), "submitted"); assert.equal((await w.call("applied", { firm: "Fictional Partners", role: "IB", ...said })).data.answer, "unclear", JSON.stringify([saved, said])); }
  const [a] = await roles({ office: "New York", requisition: "R123" }); assert.equal((await w.log(news({ role: "IB", office: "Multiple", requisition: "N/A" }))).saved, true, "a gap in the news is the same as leaving it out"); assert.equal(await status(a), "rejected");
});
await test("H11 a chat with two people credits only the email that led to it", async () => {
  await w.wipe(); const { now } = await w.cycles(), x = await w.person(), y = await w.person(), a = await w.mail(x, "2026-10-01", { cycle: now }); await w.mail(y, "2026-10-02", { cycle: now }); await w.reply(x, a, "2026-10-04"); await w.chat([x, y], "2026-10-10", { attempt: a }); const o = await out(); assert.deepEqual(counts(o), [2, 1, 1]); assert.deepEqual(o.who.met, [x]);
});
await test("H12 a LinkedIn conversation and an email to one person are kept apart", async () => {
  await w.wipe(); const { now } = await w.cycles(), x = await w.person(), l = await w.mail(x, "2026-10-01", { cycle: now, channel: "linkedin" }), a = await w.mail(x, "2026-10-05", { cycle: now, step: "fresh" }); await w.reply(x, l, "2026-10-06"); await w.chat(x, "2026-10-12", { came_from: "linkedin", attempt: l }); assert.deepEqual(counts(await out()), [1, 0, 0], "the email is counted and earned nothing"); assert.ok(a);
  const y = await w.person(), m = await w.mail(y, "2026-10-01", { cycle: now, channel: "linkedin" }); await w.reply(y, m, "2026-10-03"); await w.mail(y, "2026-10-08", { cycle: now, step: "fresh" }); const o = await out(); assert.equal(o.n, 1); assert.deepEqual(o.known, [y], "already talking on LinkedIn, so the email was not cold");
});
await test("H13 a bounced address that was corrected is one person reached", async () => { await w.wipe(); const { now } = await w.cycles(), x = await w.person(); await w.mail(x, "2026-10-01", { cycle: now, delivery: "bounced" }); const b = await w.mail(x, "2026-10-02", { cycle: now, step: "fresh" }); await w.reply(x, b, "2026-10-04"); const o = await out(); assert.deepEqual([...counts(o), o.bounced], [1, 1, 0, 0]); });
await test("H14 two assistants reporting one event at the same moment save it once", async () => {
  const [a, b] = await roles({ office: "New York" }, { office: "Chicago" }), both = await Promise.all([w.log(news({ role: "IB", office: "New York", text: "one" }), "claude"), w.log(news({ role: "Investment Banking", office: "NYC", text: "two" }), "chatgpt")]); assert.equal(both.filter((r) => r.saved === true).length, 1, JSON.stringify(both)); assert.equal((await steps(a)).filter((s) => /rejected/.test(s)).length, 1); assert.equal(await status(b), "submitted");
  await roles({ office: "New York" }, { office: "Chicago" }); const asks = await Promise.all(["IB", "Investment Banking", "ib", "IBD"].map((role, i) => w.log(news({ role }), i % 2 ? "claude" : "chatgpt"))); assert.ok(asks.every((r) => r.asked), JSON.stringify(asks)); assert.equal(await asked(), 1);
});
await test("H15 what the forms suggest is what the rules accept", async () => {
  await w.wipe(); const { now } = await w.cycles(), giver = await w.person(), x = await w.person(), a = await w.mail(x, "2026-12-01", { cycle: now, route: "introduction" }), n = nextMessage(await w.book(), x, "2026-12-10"); assert.deepEqual([n.step, n.route, n.follows], ["follow_up", "introduction", a]); await w.save([add("attempt", { person: x, channel: "email", day: "2026-12-10", delivery: "sent", ...n })], "2026-12-10"); assert.ok(giver);
  const y = await w.person(), m = await w.mail(y, "2026-11-01", { cycle: now }); await w.reply(y, m, "2026-11-03"); assert.equal(nextMessage(await w.book(), y, "2026-12-10").route, "existing", "someone who answered is not written to cold"); assert.equal(nextMessage(await w.book(), await w.person(), "2026-12-10").route, undefined, "and nothing is assumed about someone new");
});
// Found on Dec 29, 2026 while reading 0.3.0's answers back against a full set of records.
// P18: "Program" in a job's title made it a different kind of thing, so the CRM said "no" about
// applications that had been sent.
await test("P18.1 a job called a Program is found, and its news lands on it", async () => {
  for (const name of ["Summer Analyst Program", "Internship Program, Museum Lending", "Investment Banking Analyst-Associate Program", "Ledger Rotation Program - Credit Intern", "Academy Credit Analyst Summer Internship"]) {
    const [a] = await roles({ name }); for (const role of [name, `Fictional Partners ${name}`, `${name} at Fictional Partners`]) { const r = (await w.call("applied", { firm: "Fictional Partners", role })).data; assert.equal(r.answer, "yes", `${role}: ${r.say}`); }
    const r = await w.log(news({ role: name })); assert.equal(r.saved, true, JSON.stringify(r)); assert.equal(await status(a), "rejected");
  }
});
await test("P18.2 adding or leaving out the word is a reason to ask at most, never a no", async () => { for (const [name, role] of [["Leadership Program", "Leadership"], ["Credit Rotation Program", "Credit Rotation"], ["Credit Summer Analyst", "Credit Summer Program"], ["Credit Summer Analyst", "Credit Program"]]) { await roles({ name }); assert.notEqual((await w.call("applied", { firm: "Fictional Partners", role })).data.answer, "no", `${name} asked as ${role}`); } });
await test("P18.3 a summit, an info session or a coffee chat is still not the job", async () => {
  const [a] = await roles({ name: "Credit Summer Analyst" }); for (const role of ["Credit Insight Summit", "Credit Info Session", "Credit Coffee Chat"]) { const r = (await w.call("applied", { firm: "Fictional Partners", role })).data; assert.equal(r.answer, "no", `${role}: ${r.say}`); const x = await w.log(news({ role })); assert.equal(x.saved, false, JSON.stringify(x)); } assert.equal(await status(a), "submitted");
  const [b] = await roles({ name: "Credit Insight Summit", kind: "program" }); assert.equal((await w.call("applied", { firm: "Fictional Partners", role: "Credit Summer Analyst" })).data.answer, "no"); assert.equal((await w.log(news({ role: "Credit Summer Analyst" }))).saved, false); assert.equal(await status(b), "submitted");
});
await test("P18.4 a role nobody saved yet is offered as what it is, so a program never counts as a job", async () => { for (const [role, kind] of [["Women in Credit Summit", "program"], ["Credit Info Session", "event"], ["Sophomore Leadership Program", "program"], ["Credit Summer Analyst Program", "job"], ["Credit Summer Analyst", "job"]]) { for (const stage of ["submitted", "assessment"]) { await roles({ name: "Markets Summer Analyst" }); const r = await w.log(news({ stage, role }));
  // An application he sent is simply added. News about one that he never mentioned is asked about first.
  if (stage === "submitted") assert.ok(r.saved && r.new_role, JSON.stringify(r)); else { const i = r.choices.findIndex((c) => /not saved yet/.test(c)); assert.ok(i >= 0, JSON.stringify(r)); assert.equal((await w.call("answer", { question: r.question, choice: r.choices[i], source: "test" })).data.saved, true); }
  assert.equal((await w.rows()).role.find((x) => x.name === role).kind, kind, role); } } });
await test("P19 a firm's longer official name is asked about, not reported as missing", async () => {
  await w.wipe(); await w.cycles(); for (const n of ["Quarry", "Bank of Fiction", "First Capital"]) await w.apply(await w.role(await w.firm(n), "Credit Summer Analyst")); const ask = async (firm) => (await w.call("applied", { firm, role: "Credit Summer Analyst" })).data;
  for (const firm of ["Quarry Bank USA", "Quarry Nikko", "Bank of Fiction Merrill"]) { const r = await ask(firm); assert.equal(r.answer, "unclear", `${firm}: ${r.say}`); assert.match(r.say, /the firm is saved as/); const x = await w.log(news({ firm, role: "Credit Summer Analyst" })); assert.equal(x.saved, false, "nothing is saved on a guess"); assert.ok(x.asked, JSON.stringify(x)); }
  for (const firm of ["First Citizens Bank", "Bank of Elsewhere", "Quarryman Group"]) assert.equal((await ask(firm)).answer, "unknown_firm", firm); assert.match((await w.call("find", { firm: "Quarry Nikko" })).data.say, /This one could be it/);
});
await test("P20 receipts that name no role count against a limit, and the answer says so", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("Fictional Partners", { cap: 3 }), g = await w.firm("Quarry", { cap: 3 }); for (const [x, name] of [[f, "Credit Summer Analyst"], [f, "Role not named, receipt 1"], [g, "Credit Summer Analyst"]]) await w.apply(await w.role(x, name, { cycle: now }));
  assert.match((await w.call("find", { firm: "Fictional Partners" })).data.limit, /allows 3 per cycle, and 2 are saved as sent\. 1 of those does not say which role/); assert.match((await w.call("find", { firm: "Quarry" })).data.limit, /allows 3 per cycle, and 1 is used\.$/);
});
await w.mf.dispose(); report("audit"); process.exit();
