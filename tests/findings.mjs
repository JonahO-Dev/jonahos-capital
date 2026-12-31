// Permanent checks for three findings on version 0.1.0. Every record is invented.
import assert from "node:assert/strict";
import { shared } from "./runtime.mjs";
import { add, edit, report, test, world } from "./world.mjs";
const { answers, applied, funnel, matchRoles, nextMessage, outreach, progress, source } = shared;
const w = await world(), brief = (o) => [o.n, o.replied, o.met];
const FALL = { from: "2026-09-08", to: "2026-12-17" };

// 1. Outreach credit ----------------------------------------------------------
await test("1.01 ChatGPT's case: a 2027 existing-relationship email is not credited to the 2026 cold one", async () => {
  await w.wipe(); const { now, next } = await w.cycles(), p = await w.person();
  await w.mail(p, "2026-10-05", { cycle: now });
  const later = await w.mail(p, "2027-10-05", { cycle: next, route: "existing" });
  await w.reply(p, later, "2027-10-06"); await w.chat(p, "2027-10-10", { attempt: later });
  const b = await w.book();
  assert.deepEqual(brief(outreach(b, FALL)), [1, 0, 0]); assert.deepEqual(brief(outreach(b, { cycle: now })), [1, 0, 0]); assert.deepEqual(brief(outreach(b, { cycle: next })), [0, 0, 0]); assert.deepEqual(brief(outreach(b)), [1, 0, 0]);
});
await test("1.02 the same case with no cycles saved at all", async () => {
  await w.wipe(); const p = await w.person(); await w.mail(p, "2026-10-05"); const later = await w.mail(p, "2027-10-05", { route: "existing" }); await w.reply(p, later, "2027-10-06"); await w.chat(p, "2027-10-10", { attempt: later });
  assert.deepEqual(brief(outreach(await w.book())), [1, 0, 0]);
});
await test("1.03 a reply or chat through a follow-up belongs to the original email", async () => {
  await w.wipe(); const { now } = await w.cycles(), p = await w.person(), first = await w.mail(p, "2026-10-01", { cycle: now }), again = await w.mail(p, "2026-10-12", { cycle: now, step: "follow_up", follows: first });
  await w.reply(p, again, "2026-10-13"); await w.chat(p, "2026-10-20", { attempt: again });
  assert.deepEqual(brief(outreach(await w.book(), FALL)), [1, 1, 1]);
});
await test("1.04 a follow-up without a link joins only when one email could be meant", async () => {
  await w.wipe(); const { now } = await w.cycles(), p = await w.person(), q = await w.person();
  await w.mail(p, "2026-10-01", { cycle: now }); const a = await w.mail(p, "2026-10-12", { cycle: now, step: "follow_up" }); await w.reply(p, a, "2026-10-13");
  await w.mail(q, "2026-10-01", { cycle: now }); await w.mail(q, "2026-10-20", { cycle: now, route: "existing", step: "fresh" }); const c = await w.mail(q, "2026-10-25", { cycle: now, step: "follow_up", route: "existing" }); await w.reply(q, c, "2026-10-26");
  const o = outreach(await w.book(), { cycle: now }); assert.deepEqual(brief(o), [2, 1, 0]); assert.deepEqual(o.who.replied, [p]);
});
await test("1.05 a fresh attempt in the same cycle counts the person once", async () => {
  await w.wipe(); const { now } = await w.cycles(), p = await w.person(); await w.mail(p, "2026-09-10", { cycle: now }); const fresh = await w.mail(p, "2026-11-20", { cycle: now, step: "fresh" }); await w.reply(p, fresh, "2026-11-21"); await w.chat(p, "2026-11-25", { attempt: fresh });
  assert.deepEqual(brief(outreach(await w.book(), { cycle: now })), [1, 1, 1]);
});
await test("1.06 two cycles are counted apart, and success in one does not reach the other", async () => {
  await w.wipe(); const { now, next } = await w.cycles(), p = await w.person(); await w.mail(p, "2026-10-01", { cycle: now }); const two = await w.mail(p, "2027-10-01", { cycle: next }); await w.reply(p, two, "2027-10-02"); await w.chat(p, "2027-10-09", { attempt: two });
  const b = await w.book(); assert.deepEqual(brief(outreach(b, { cycle: now })), [1, 0, 0]); assert.deepEqual(brief(outreach(b, { cycle: next })), [1, 1, 1]); assert.deepEqual(brief(outreach(b)), [2, 1, 1]); assert.equal(outreach(b).people.length, 1);
});
await test("1.07 a named connection gets its own credit, and the unanswered cold email gets none", async () => {
  await w.wipe(); const { now } = await w.cycles(), p = await w.person(); await w.mail(p, "2026-10-01", { cycle: now }); const named = await w.mail(p, "2026-11-01", { cycle: now, step: "fresh", route: "named" }); await w.reply(p, named, "2026-11-02"); await w.chat(p, "2026-11-08", { attempt: named });
  const o = outreach(await w.book(), { cycle: now, group: (_, s) => s.route }); assert.deepEqual(brief(o), [1, 1, 1]);
  const g = Object.fromEntries(o.groups.map((x) => [x.name, brief(x)])); assert.deepEqual(g, { cold: [1, 0, 0], named: [1, 1, 1] });
});
await test("1.08 existing relationships, introductions and events are never cold or named outreach", async () => {
  await w.wipe(); for (const route of ["existing", "introduction", "event"]) { const p = await w.person(), a = await w.mail(p, "2026-10-01", { route }); await w.reply(p, a, "2026-10-02"); await w.chat(p, "2026-10-05", { attempt: a }); }
  assert.deepEqual(brief(outreach(await w.book())), [0, 0, 0]);
});
await test("1.09 LinkedIn, introductions, events and meeting in person do not credit an unanswered email", async () => {
  await w.wipe(); for (const came_from of ["linkedin", "introduction", "event", "in_person", "existing", "other"]) { const p = await w.person(); await w.mail(p, "2026-10-01"); const dm = came_from === "linkedin" ? await w.mail(p, "2026-10-08", { channel: "linkedin", step: "fresh" }) : null; if (dm) await w.reply(p, dm, "2026-10-09"); await w.chat(p, "2026-10-20", { came_from, attempt: dm }); }
  const o = outreach(await w.book()); assert.deepEqual(brief(o), [6, 0, 0]); assert.deepEqual(o.unclear, []);
});
await test("1.10 several chats with one person count once", async () => {
  await w.wipe(); const p = await w.person(), a = await w.mail(p, "2026-10-01"); await w.reply(p, a, "2026-10-02"); await w.chat(p, "2026-10-05", { attempt: a }); await w.chat(p, "2026-10-19", { attempt: a }); await w.chat(p, "2026-11-19", { came_from: "existing" });
  assert.deepEqual(brief(outreach(await w.book())), [1, 1, 1]);
});
await test("1.11 a very late reply is credited to the email it answers, and to that email's period", async () => {
  await w.wipe(); const { now, next } = await w.cycles(), p = await w.person(), a = await w.mail(p, "2026-10-01", { cycle: now }); await w.mail(p, "2027-08-01", { cycle: next }); await w.reply(p, a, "2027-08-20");
  const b = await w.book(); assert.deepEqual(brief(outreach(b, FALL)), [1, 1, 0]); assert.deepEqual(brief(outreach(b, { cycle: next })), [1, 0, 0]);
});
await test("1.12 an unclear origin is listed, not credited, until he says what it was", async () => {
  await w.wipe(); const [p, q, r] = [await w.person(), await w.person(), await w.person()], a = await w.mail(p, "2026-10-01"); await w.mail(q, "2026-10-01"); await w.mail(r, "2026-10-01");
  const m = await w.chat(p, "2026-10-09", { came_from: "unclear" }); await w.chat(q, "2026-10-09"); await w.reply(r, null, "2026-10-09");
  let o = outreach(await w.book()); assert.deepEqual(brief(o), [3, 0, 0]); assert.deepEqual(o.unclear.sort(), [p, q, r].sort());
  await w.save([edit("meeting", await w.row("meeting", m), { came_from: "email", attempt: a })]); o = outreach(await w.book()); assert.deepEqual(brief(o), [3, 0, 1]); assert.equal(o.unclear.length, 2);
});
await test("1.13 planned, canceled and interview meetings are not networking results", async () => {
  await w.wipe(); for (const more of [{ state: "scheduled" }, { state: "canceled" }, { purpose: "interview" }, { purpose: "program" }]) { const p = await w.person(), a = await w.mail(p, "2026-10-01"); await w.chat(p, "2026-10-09", { attempt: a, ...more }); }
  assert.deepEqual(brief(outreach(await w.book())), [4, 0, 0]);
});
await test("1.14 a colleague who joins a chat does not make their own unanswered email a success", async () => {
  await w.wipe(); const p = await w.person(), q = await w.person(), a = await w.mail(p, "2026-10-01"); await w.mail(q, "2026-10-01"); await w.reply(p, a, "2026-10-02"); await w.chat([p, q], "2026-10-09", { attempt: a });
  const o = outreach(await w.book()); assert.deepEqual(brief(o), [2, 1, 1]); assert.deepEqual(o.who.met, [p]);
});
await test("1.15 bounces stay in the total, and a working resend is not a bounce", async () => {
  await w.wipe(); const p = await w.person(), q = await w.person(), a = await w.mail(p, "2026-10-01"); await w.reply(p, a, "2026-10-01", "bounce"); await w.mail(q, "2026-10-01", { delivery: "bounced" }); const c = await w.mail(q, "2026-10-03", { step: "fresh" }); await w.reply(q, c, "2026-10-04");
  const o = outreach(await w.book()); assert.deepEqual([...brief(o), o.bounced], [2, 1, 0, 1]);
});
await test("1.16 contradictory links are refused", async () => {
  await w.wipe(); const p = await w.person(), q = await w.person(), a = await w.mail(p, "2026-10-01"), other = await w.mail(q, "2026-10-01");
  const chat = (person, more) => [add("meeting", { purpose: "networking", came_from: "email", day: "2026-10-09", state: "done", attempt: a, ...more }, "m"), add("meeting_person", { meeting: "@m", person })];
  for (const bad of [chat(p, { came_from: "introduction" }), chat(p, { attempt: other }), chat(p, { day: "2026-09-01" }), [add("reply", { person: p, attempt: other, kind: "personal", day: "2026-10-09" })], [add("reply", { person: p, attempt: a, kind: "personal", day: "2026-09-01" })], [add("attempt", { person: q, channel: "email", step: "follow_up", route: "cold", day: "2026-10-05", delivery: "sent", follows: a })], [add("attempt", { person: p, channel: "linkedin", step: "follow_up", route: "cold", day: "2026-10-05", delivery: "sent", follows: a })]]) assert.equal((await w.refused(bad)).code, "value");
  const m = await w.chat(p, "2026-10-09", { attempt: a }); await w.save([edit("meeting", await w.row("meeting", m), { came_from: "introduction" })]); assert.equal((await w.row("meeting", m)).attempt, null, "changing the source drops the email's credit"); assert.deepEqual(brief(outreach(await w.book())), [2, 0, 0]);
});
await test("1.17 the form suggests a source only when the records point to one", async () => {
  await w.wipe(); const p = await w.person(), day = "2026-12-01"; let b = await w.book(); assert.deepEqual(source(b, p, day), { came_from: null, attempt: null });
  const a = await w.mail(p, "2026-10-01"); b = await w.book(); assert.equal(source(b, p, day).came_from, null, "an email alone proves nothing"); assert.equal(answers(b, p, day), a);
  await w.reply(p, a, "2026-10-03"); assert.deepEqual(source(await w.book(), p, day), { came_from: "email", attempt: a });
  await w.chat(p, "2026-10-10", { attempt: a }); assert.deepEqual(source(await w.book(), p, day), { came_from: "existing", attempt: null }, "after a chat, the next one comes from the relationship");
  await w.mail(p, "2026-11-01", { route: "existing", step: "fresh" }); assert.equal(source(await w.book(), p, day).came_from, "existing", "the latest email gets no credit just for being latest"); assert.equal(answers(await w.book(), p, day), null, "two open conversations, so it asks");
  const q = await w.person(undefined, { origin: "introduction" }); assert.equal(source(await w.book(), q, day).came_from, "introduction"); assert.equal(nextMessage(await w.book(), q, day).step, "first"); assert.equal(nextMessage(await w.book(), p, "2026-11-05").step, "follow_up"); assert.equal(nextMessage(await w.book(), p, "2027-10-05").step, "fresh");
});
// The same shape as his verified fall result, rebuilt with 149 invented people.
await test("1.18 the fall baseline reproduces: 149 emailed, 21 replied, 15 met, whatever happens later", async () => {
  await w.wipe(); const { now, next } = await w.cycles(), many = async (list, day = w.today) => { for (let i = 0; i < list.length; i += 50) await w.save(list.slice(i, i + 50), day); }, id = (n) => "C" + String(n).padStart(4, "0");
  await many(Array.from({ length: 175 }, (_, i) => add("person", { name: `Invented Contact ${i + 1}`, origin: "cold_email", strength: "prospect", contact: "open" })));
  const day = (i) => shared.shift("2026-09-08", i % 95), plan = [];
  for (let i = 1; i <= 149; i++) { const named = i > 144; plan.push({ i, named, bounced: i > 130 && i <= 141, replied: named ? i <= 147 : i <= 18, met: named ? i <= 146 : i <= 13 }); }
  await many(plan.map((x) => add("attempt", { person: id(x.i), cycle: now, channel: "email", step: "first", route: x.named ? "named" : "cold", day: day(x.i), delivery: x.bounced ? "bounced" : "sent" })));
  const mail = Object.fromEntries((await w.rows()).attempt.map((a) => [a.person, a.id]));
  await many(plan.filter((x) => x.replied).map((x) => add("reply", { person: id(x.i), attempt: mail[id(x.i)], kind: "personal", day: shared.shift(day(x.i), 2) })));
  for (const x of plan.filter((x) => x.met)) await w.save([add("meeting", { purpose: "networking", came_from: "email", attempt: mail[id(x.i)], day: shared.shift(day(x.i), 5), state: "done" }, "m"), add("meeting_person", { meeting: "@m", person: id(x.i) }), ...(x.i % 3 ? [] : [add("meeting", { purpose: "networking", came_from: "existing", day: shared.shift(day(x.i), 12), state: "done" }, "n"), add("meeting_person", { meeting: "@n", person: id(x.i) })])]);
  const check = async (words) => { const o = outreach(await w.book(), { ...FALL, group: (_, s) => s.route }), g = Object.fromEntries(o.groups.map((x) => [x.name, brief(x)])); assert.deepEqual([...brief(o), o.bounced], [149, 21, 15, 11], words); assert.deepEqual(g, { cold: [144, 18, 13], named: [5, 3, 2] }, words); };
  await check("the baseline itself");
  // Other origins that same fall, then a second season with many of the same people.
  for (let i = 150; i <= 175; i++) { const route = ["introduction", "event", "existing"][i % 3], { a } = await w.save([add("attempt", { person: id(i), cycle: now, channel: i % 2 ? "email" : "linkedin", step: "first", route: i % 2 ? route : "cold", day: day(i), delivery: "sent" }, "a")]); await w.reply(id(i), a, "2026-12-20"); await w.chat(id(i), "2026-12-22", { came_from: i % 2 ? "email" : "linkedin", attempt: a }); }
  for (const i of [30, 31, 32]) await w.chat(id(i), "2026-11-20", { came_from: "introduction" }); await w.chat(id(33), "2026-11-20", { purpose: "interview", came_from: "other" });
  await check("other origins in the same fall");
  for (let i = 20; i <= 60; i++) { const a = await w.mail(id(i), "2027-10-01", { cycle: next, step: "fresh", route: i % 2 ? "existing" : "cold" }); if (i % 4 < 2) { await w.reply(id(i), a, "2027-10-03"); await w.chat(id(i), "2027-10-08", { attempt: a }); } }
  await check("a second season");
  // 21 emails that second season were marked cold. Two of them went to people he had already met
  // through an introduction in November 2026, so since 0.2.1 those are listed, not counted.
  const later = outreach(await w.book(), { cycle: next }); assert.equal(later.n, 19); assert.deepEqual(later.known.toSorted(), [id(30), id(32)]);
});

// 2. Which application --------------------------------------------------------
const stages = async () => (await w.rows()).stage.length, unchanged = async (args, why) => { const n = await stages(), apps = JSON.stringify((await w.rows()).application), r = await w.log(args); assert.equal(r.saved, false, `${why}: ${JSON.stringify(r).slice(0, 300)}`); assert.ok(r.asked, `${why} should ask: ${JSON.stringify(r).slice(0, 300)}`); assert.equal(await stages(), n, why); assert.equal(JSON.stringify((await w.rows()).application), apps, why); return r; };
const lands = async (args, application, why) => { const n = await stages(), r = await w.log(args); assert.equal(r.saved, true, `${why}: ${JSON.stringify(r).slice(0, 400)}`); const all = (await w.rows()).stage; assert.equal(all.length, n + 1, why); assert.equal(all.at(-1).application, application, why); return r; };
const ask = async (q) => (await w.call("applied", q)).data, sorted = (r) => Object.fromEntries(r.records.map((x) => [x.requisition ?? x.office, x.match]));
await test("2.01 ChatGPT's case: asking about 222 when only 111 was sent", async () => {
  await w.wipe(); const f = await w.firm("Fictional Partners"), r = await w.role(f, "Investment Banking Summer Analyst", { office: "New York", requisition: "111" }), a = await w.apply(r);
  const no = await ask({ firm: "Fictional Partners", requisition: "222" }); assert.equal(no.answer, "no"); assert.match(no.say, /No application to requisition 222 is recorded.*requisition is 111, not 222/); assert.equal(no.records[0].match, "different"); assert.equal(no.records[0].matches, false);
  assert.equal((await ask({ firm: "Fictional Partners", requisition: "111" })).answer, "yes");
  await unchanged({ firm: "Fictional Partners", office: "Chicago", stage: "rejected" }, "Chicago is not New York"); await unchanged({ firm: "Fictional Partners", requisition: "222", stage: "interview", round: "first", day: "2027-01-05" }, "222 is not 111");
  assert.equal((await w.row("application", a)).status, "submitted"); await lands({ firm: "Fictional Partners", requisition: "111", stage: "rejected" }, a, "the exact one still saves");
});
await test("2.02 one conflicting fact is enough, whichever fact it is", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("Fictional Partners"), r = await w.role(f, "Restructuring Summer Analyst", { cycle: now, office: "New York", requisition: "111", team: "Restructuring", division: "Investment Banking" }); await w.apply(r);
  const right = { firm: "Fictional Partners", role: "Restructuring Summer Analyst", office: "New York", team: "Restructuring", division: "Investment Banking", requisition: "111", cycle: "Summer 2028" }; assert.equal((await ask(right)).answer, "yes");
  for (const [k, v] of Object.entries({ office: "Chicago", team: "Mergers", division: "Asset Management", cycle: "Summer 2029", role: "Equity Research Summer Analyst" })) { const { requisition: _, ...rest } = right, x = await ask({ ...rest, [k]: v }); assert.equal(x.answer, "no", `${k}: ${x.say}`); await unchanged({ ...rest, [k]: v, stage: "rejected" }, k); const both = await ask({ ...right, [k]: v }); assert.equal(both.answer, "unclear", `${k} against a matching number: ${both.say}`); await unchanged({ ...right, [k]: v, stage: "offer" }, k + " with the right number"); }
  assert.equal((await ask({ ...right, requisition: "222" })).answer, "no"); assert.equal((await ask({ firm: "Fictional Partners", role: "Restructuring Full-Time Analyst" })).answer, "no"); assert.equal((await ask({ firm: "Fictional Partners", role: "Restructuring Summer Associate" })).answer, "no");
});
await test("2.03 missing evidence is not a match", async () => {
  await w.wipe(); const f = await w.firm("Fictional Partners"), a = await w.apply(await w.role(f, "Investment Banking Summer Analyst", { office: "New York" }));
  const x = await ask({ firm: "Fictional Partners", requisition: "222" }); assert.equal(x.answer, "unclear"); assert.match(x.say, /no requisition is saved/); await unchanged({ firm: "Fictional Partners", requisition: "222", stage: "rejected" }, "no requisition saved");
  await unchanged({ firm: "Fictional Partners", stage: "rejected" }, "only the firm was named"); await unchanged({ firm: "Fictional Partners", role: "Summer Analyst", stage: "rejected" }, "a title that fits any role"); await unchanged({ firm: "Fictional Partners", role: "Investment Banking, Healthcare", stage: "rejected" }, "a group nobody saved"); await unchanged({ firm: "Fictional Partners", office: "New York", stage: "rejected" }, "an office alone");
  await lands({ firm: "Fictional Partners", role: "Investment Banking", stage: "receipt" }, a, "the role is named");
});
await test("2.04 the same place and group in other words still match", async () => {
  await w.wipe(); const f = await w.firm("J.P. Fictional & Co.", { aliases: "JPF, Fictional Chase" }); await w.apply(await w.role(f, "Leveraged Finance Summer Analyst", { office: "New York, NY", requisition: "JR-20455", team: "Leveraged Finance" })); await w.apply(await w.role(f, "Mergers & Acquisitions Summer Analyst", { office: "Houston / Dallas", requisition: "JR-30001" }));
  for (const q of [{ firm: "JP Fictional", role: "LevFin" }, { firm: "jpf", office: "NYC", role: "Lev Fin Analyst" }, { firm: "Fictional Chase", requisition: "JR 20455" }, { firm: "J.P. Fictional", requisition: "req jr20455" }, { firm: "JPF", role: "M&A", office: "Dallas" }]) assert.equal((await ask(q)).answer, "yes", JSON.stringify(q));
  // Since 0.2.1 a bare number is asked about, because R20455 and JR20455 can be two jobs (P15).
  assert.equal((await ask({ firm: "JPF", requisition: "20455" })).answer, "unclear"); assert.equal((await ask({ firm: "JPF", requisition: "455" })).answer, "no"); assert.equal((await ask({ firm: "JPF", role: "M&A", office: "Atlanta" })).answer, "no");
});
// Fictional organizations with multiple divisions and offices. All names invented.
await test("2.05: two groups in one office with their own applications", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("Quill Jasper Thorne Partners", { aliases: "QJT", cap: 2 }), rx = await w.apply(await w.role(f, "Restructuring and Special Situations Summer Analyst", { cycle: now, office: "New York", team: "Restructuring" })), sa = await w.apply(await w.role(f, "Strategic Advisory Summer Analyst", { cycle: now, office: "New York", team: "Strategic Advisory" })); await w.role(f, "Strategic Advisory Summer Analyst", { cycle: now, office: "London", team: "Strategic Advisory" });
  await unchanged({ firm: "QJT", office: "New York", stage: "assessment" }, "two New York groups"); await lands({ firm: "QJT", role: "Restructuring", stage: "assessment" }, rx, "group named"); await lands({ firm: "QJT Partners", team: "Strategic Advisory", office: "New York", stage: "rejected" }, sa, "group and office named"); assert.equal((await w.row("application", rx)).status, "assessment");
  assert.equal((await ask({ firm: "QJT", role: "Strategic Advisory", office: "London" })).answer, "no"); await unchanged({ firm: "QJT", role: "Strategic Advisory", office: "London", stage: "interview", round: "first", day: "2027-01-08" }, "London was never sent");
});
await test("2.06: one title in several offices", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("Fictional Freres"), id = {}; for (const [office, requisition] of [["New York", "4001"], ["Chicago", "4002"], ["Houston", "4003"]]) id[office] = await w.apply(await w.role(f, "Financial Advisory Summer Analyst", { cycle: now, office, requisition }));
  const all = await ask({ firm: "Fictional Freres", role: "Financial Advisory" }); assert.equal(all.answer, "yes"); assert.match(all.say, /^Yes, 3 times/); await unchanged({ firm: "Fictional Freres", role: "Financial Advisory", stage: "rejected" }, "no office named");
  await lands({ firm: "Fictional Freres", role: "Financial Advisory", office: "Chicago", stage: "rejected" }, id.Chicago, "office named"); await lands({ firm: "Fictional Freres", requisition: "4003", stage: "interview", round: "first", day: "2027-01-08" }, id.Houston, "number named"); assert.equal((await w.row("application", id["New York"])).status, "submitted");
  assert.deepEqual(sorted(await ask({ firm: "Fictional Freres", office: "Atlanta", role: "Financial Advisory" })), { 4001: "different", 4002: "different", 4003: "different" }); const clash = await unchanged({ firm: "Fictional Freres", requisition: "4001", office: "Chicago", stage: "offer" }, "the number and the office disagree"); assert.match(JSON.stringify(clash), /office is New York, not Chicago/);
});
await test("2.07: divisions, a related firm and one shared limit", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("J.P. Fictional", { aliases: "JPF", cap: 3 }), pb = await w.firm("J.P. Fictional Private Bank", { parent: f }), ib = await w.apply(await w.role(f, "Investment Banking Summer Analyst", { cycle: now, office: "New York", division: "Investment Banking" })), mk = await w.apply(await w.role(f, "Markets Summer Analyst", { cycle: now, office: "New York", division: "Markets" })); await w.apply(await w.role(pb, "Private Bank Summer Analyst", { cycle: now, office: "New York" }));
  const x = await ask({ firm: "JPF", role: "Asset Management" }); assert.equal(x.answer, "no"); assert.deepEqual([x.limit.used, x.limit.cap, x.limit.left], [3, 3, 0]); assert.match(x.say, /J\.P\. Fictional allows 3 per cycle across its firms, and 3 are used/); assert.equal((await ask({ firm: "J.P. Fictional Private Bank" })).limit.left, 0);
  await lands({ firm: "JPF", division: "Markets", stage: "rejected" }, mk, "division named"); await lands({ firm: "JP Fictional", role: "Investment Banking", stage: "assessment" }, ib, "role named"); await unchanged({ firm: "JPF", role: "Private Bank", stage: "rejected" }, "it was sent to a related firm");
});
await test("2.08: near-identical titles across groups", async () => {
  await w.wipe(); const { now } = await w.cycles(), f = await w.firm("Fictionstone"), id = {}; for (const team of ["Private Equity", "Private Credit", "Portfolio Operations", "Real Estate"]) id[team] = await w.apply(await w.role(f, `${team} Summer Analyst`, { cycle: now, office: "New York", team }));
  await lands({ firm: "Fictionstone", role: "Private Credit Summer Analyst", stage: "rejected" }, id["Private Credit"], "Private Credit is not Private Equity"); assert.equal((await w.row("application", id["Private Equity"])).status, "submitted"); await unchanged({ firm: "Fictionstone", role: "Private Summer Analyst", stage: "rejected" }, "half a title"); assert.equal((await ask({ firm: "Fictionstone", role: "Infrastructure" })).answer, "no"); await unchanged({ firm: "Fictionstone", stage: "interview" }, "only the firm");
});
await test("2.09: the same role last year and this year, one of them closed", async () => {
  await w.wipe(); const { now } = await w.cycles(), { old } = await w.save([add("cycle", { name: "Summer 2027", kind: "summer", active: 0 }, "old")]), f = await w.firm("Ray Fictional"), past = await w.apply(await w.role(f, "Investment Banking Summer Analyst", { cycle: old, office: "Atlanta" }), [["submitted", "2025-10-01"], ["rejected", "2025-12-01"]]), here = await w.apply(await w.role(f, "Investment Banking Summer Analyst", { cycle: now, office: "Atlanta" }));
  await lands({ firm: "Ray Fictional", role: "Investment Banking", stage: "interview", round: "first", day: "2027-01-06" }, here, "this year's is the live one"); assert.equal((await w.row("application", past)).status, "rejected"); assert.equal((await ask({ firm: "Ray Fictional", role: "Investment Banking", cycle: "2027" })).say.includes("Summer 2027"), true); assert.equal((await ask({ firm: "Ray Fictional", role: "Investment Banking", cycle: "2029" })).answer, "no");
  await w.wipe(); const c = await w.cycles(), { o } = await w.save([add("cycle", { name: "Summer 2027", kind: "summer", active: 0 }, "o")]), g = await w.firm("Ray Fictional"); await w.apply(await w.role(g, "Investment Banking Summer Analyst", { cycle: o, office: "Atlanta" }), [["submitted", "2025-10-01"]]); await unchanged({ firm: "Ray Fictional", role: "Investment Banking", stage: "rejected" }, "only last year's is saved"); assert.ok(c.now);
});
await test("2.10 a firm with a similar name is not the same firm", async () => {
  await w.wipe(); const f = await w.firm("First Republic Partners"), a = await w.apply(await w.role(f, "Credit Summer Analyst")); assert.equal((await ask({ firm: "First Capital" })).answer, "unknown_firm"); assert.equal((await ask({ firm: "Republic First Credit", role: "Credit" })).answer, "unclear"); await unchanged({ firm: "First Republic Securities", role: "Credit", stage: "rejected" }, "a different common word"); await lands({ firm: "First Republic", role: "Credit", stage: "rejected" }, a, "a clear short form");
});
await test("2.11 a question offers the choices, and the answer is what gets saved", async () => {
  await w.wipe(); const f = await w.firm("Fictional Partners"), ny = await w.apply(await w.role(f, "Investment Banking Summer Analyst", { office: "New York", requisition: "111" })), r = await unchanged({ firm: "Fictional Partners", role: "Investment Banking", office: "Chicago", requisition: "222", stage: "interview", round: "first", day: "2027-01-05" }, "new role");
  assert.match(r.known, /No saved application fits.*requisition is 111, not 222; office is New York, not Chicago/); assert.match(r.choices[1], /A role that is not saved yet: Investment Banking, Chicago, 222/); const q = (await w.rows()).question.at(-1); assert.equal((await w.post("commit", { request: "answer-the-question-1", day: w.today, answer: { id: q.id, choice: 1 } })).status, 200);
  const all = await w.rows(), made = all.role.at(-1); assert.deepEqual([made.office, made.requisition], ["Chicago", "222"]); assert.equal(all.application.find((x) => x.role === made.id).status, "interview"); assert.equal(all.application.find((x) => x.id === ny).status, "submitted"); assert.equal(all.question.at(-1).state, "answered");
});
await test("2.12 the website and both assistants sort the roles the same way", async () => {
  const b = await w.book(); for (const q of [{ firm: "Fictional Partners" }, { firm: "Fictional Partners", requisition: "222" }, { firm: "Fictional Partners", office: "Boston" }]) { const [x, y] = [await w.call("applied", q, "claude"), await w.call("applied", q, "chatgpt")], own = applied(b, q); assert.deepEqual(x, y); assert.equal(x.data.say, own.say); assert.deepEqual(x.data.records, JSON.parse(JSON.stringify(own.records, (k, v) => v ?? undefined)), "the same answer, without the blanks"); assert.equal(matchRoles(b, q).list.length, own.records.length); }
});

// 3. Interview analytics ------------------------------------------------------
const table = async (key = "count") => Object.fromEntries(funnel(await w.book()).map((s) => [s.code, s[key]]));
const only = async (...steps) => { await w.wipe(); const f = await w.firm("Fictional Partners"); for (const [i, s] of steps.entries()) await w.apply(await w.role(f, `Role number ${i + 1} group ${"abcdefghij"[i]}`), s); return { done: await table(), top: await table("furthest"), ahead: await table("ahead"), all: progress(await w.book()) }; };
const S = ["submitted", "2026-10-01"];
await test("3.01 ChatGPT's case: one completed final round is only a final round", async () => {
  const { done, top, all } = await only([S, ["interview", "2026-11-01", "final"]]); assert.deepEqual(done, { submitted: 1, first: 0, second: 0, final: 1, offer: 0 }); assert.deepEqual(top, { submitted: 0, first: 0, second: 0, final: 1, offer: 0 }); assert.equal(all.skipped.length, 1); assert.equal((await w.rows()).stage.length, 2, "no round was written to fill the gap");
});
await test("3.02 a skipped second round stays skipped", async () => { const { done, all } = await only([S, ["interview", "2026-10-20", "first"], ["interview", "2026-11-01", "final"], ["offer", "2026-11-05"]]); assert.deepEqual(done, { submitted: 1, first: 1, second: 0, final: 1, offer: 1 }); const first = all.steps.find((s) => s.code === "first"); assert.deepEqual([first.next, first.settled], [1, 1]); });
await test("3.03 a direct superday invitation is progress, not a completed round", async () => { const { done, top, ahead } = await only([S, ["interview", "2027-01-15", "final", "scheduled"]], [S, ["interview", "2026-12-28", "final", "invited"]]); assert.equal(done.final, 0); assert.equal(ahead.final, 2); assert.equal(top.final, 2); assert.equal(done.first, 0); });
await test("3.04 an interview whose date passed is not completed until someone says so", async () => { const { done, ahead } = await only([S, ["interview", "2026-11-15", "first", "scheduled"]]); assert.deepEqual([done.first, ahead.first], [0, 1]); });
await test("3.05 a direct offer counts as an offer and nothing else", async () => { const { done, top } = await only([S, ["offer", "2026-11-05"]]); assert.deepEqual(done, { submitted: 1, first: 0, second: 0, final: 0, offer: 1 }); assert.equal(top.offer, 1); });
await test("3.06 assessments, HireVues and standalone case studies are not interview rounds", async () => { const { done, top, all } = await only([S, ["assessment", "2026-10-10"]], [S, ["case", "2026-10-10"]], [S, ["assessment", "2026-12-20", null, "scheduled"]]); assert.deepEqual(done, { submitted: 3, first: 0, second: 0, final: 0, offer: 0 }); assert.equal(top.submitted, 3); assert.deepEqual([all.assessments.done, all.assessments.due, all.cases.done], [1, 1, 1]); });
await test("3.07 an interview with no round named keeps its own line", async () => { const { done } = await only([S, ["interview", "2026-11-01"]], [S, ["interview", "2026-11-01", "other"]]); assert.deepEqual(done, { submitted: 2, interview: 2, first: 0, second: 0, final: 0, offer: 0 }); });
await test("3.08 a canceled interview counts nowhere", async () => { const { done, top, ahead } = await only([S, ["interview", "2026-11-01", "first", "canceled"]]); assert.deepEqual([done.first, top.first, ahead.first, top.submitted], [0, 0, 0, 1]); assert.equal((await w.rows()).application[0].status, "submitted"); });
await test("3.09 pending, rejected and withdrawn are kept apart in the rate", async () => {
  const one = ["interview", "2026-11-01", "first"], { all } = await only([S, one], [S, one, ["rejected", "2026-11-10"]], [S, one, ["withdrawn", "2026-11-10"]], [S, one, ["interview", "2026-11-20", "second"]]), first = all.steps.find((s) => s.code === "first");
  assert.deepEqual([first.count, first.next, first.settled, first.waiting, first.withdrew], [4, 1, 2, 1, 1]);
});
await test("3.10 a rejection removes what was still ahead", async () => { const { ahead, top } = await only([S, ["interview", "2027-01-15", "first", "scheduled"], ["rejected", "2026-12-20"]]); assert.deepEqual([ahead.first, top.submitted], [0, 1]); });
await test("3.11 a missing submission date is shown, not invented", async () => { const { done, all } = await only([["interview", "2026-11-01", "second"]]); assert.deepEqual([done.submitted, done.second, all.undated.length], [1, 1, 1]); assert.equal((await w.rows()).application[0].sent_day, null); });
await test("3.12 a guess never enters the counts", async () => { const { done } = await only([S, ["interview", "2026-11-01", "first", "done", "inferred"], ["offer", "2026-11-05", null, "done", "estimated"]]); assert.deepEqual(done, { submitted: 1, first: 0, second: 0, final: 0, offer: 0 }); assert.equal((await w.rows()).question.length, 0); });
await test("3.13 the furthest points add up to every application, once each", async () => {
  const { top, all } = await only([S], [S, ["interview", "2026-11-01", "first"]], [S, ["interview", "2026-11-01", "final"]], [S, ["offer", "2026-11-05"], ["declined", "2026-11-06"]], [S, ["interview", "2026-11-01", "second"], ["interview", "2027-01-15", "final", "scheduled"]]); assert.equal(Object.values(top).reduce((x, y) => x + y), all.total); assert.equal(all.total, 5); assert.deepEqual(top, { submitted: 1, first: 1, second: 0, final: 2, offer: 1 });
});
await test("3.14 programs and other cycles stay out of a cycle's numbers", async () => { await w.wipe(); const { now, next } = await w.cycles(), f = await w.firm("Fictional Partners"); await w.apply(await w.role(f, "Analyst one", { cycle: now })); await w.apply(await w.role(f, "Analyst two", { cycle: next })); await w.apply(await w.role(f, "Insight day", { cycle: now, kind: "program" })); const b = await w.book(); assert.equal(funnel(b, now)[0].count, 1); assert.equal(funnel(b)[0].count, 2); });
report("finding"); await w.mf.dispose(); process.exit();
