// Invents whole recruiting seasons where the truth is known, saves only what a person would
// have written down, and compares the CRM's numbers with a separate, much simpler count.
import assert from "node:assert/strict";
import { memory } from "../crm/shared/memory.js";
import { shared } from "./runtime.mjs";
import { add, report, test, world } from "./world.mjs";
const { applied, book, matchRoles, outreach, progress, shift } = shared;
let seed = +(process.env.SEED ?? 20261229);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32), some = (p) => rnd() < p, pick = (l) => l[Math.floor(rnd() * l.length)], many = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const desk = () => { const m = memory(); let n = 0; return { m, save: async (changes, day) => (await m.save({ request: `truth-${String(++n).padStart(6, "0")}`, day, at: day + "T18:00:00Z", who: "owner", owner: true, changes })).names, book: () => book(Object.fromEntries(Object.entries(m.rows()).map(([t, l]) => [t, l.filter((r) => !r.archived)]))) }; };

// The same count, done the slow way: each approach is known, and so is every sign of contact.
async function season(d, number, { gaps }) {
  const { c1, c2 } = await d.save([add("cycle", { name: "Summer 2027", kind: "summer", active: 0 }, "c1"), add("cycle", { name: "Summer 2028", kind: "summer", active: 1 }, "c2")], "2025-08-01"), start = { [c1]: "2025-09-01", [c2]: "2026-09-01" }, truth = [], touched = [];
  for (let i = 0; i < 14; i++) {
    const { p } = await d.save([add("person", { name: `Person ${number} ${i}`, origin: pick(["cold_email", "linkedin", "introduction", "existing"]), strength: "prospect", contact: "open" }, "p")], "2025-08-02");
    for (const cycle of [c1, c2]) {
      let day = shift(start[cycle], many(0, 20));
      for (let k = many(0, 3); k > 0; k--) {
        const seq = { person: p, cycle, day, channel: some(0.8) ? "email" : "linkedin", route: pick(["cold", "cold", "named", "existing", "introduction"]), replied: false, met: false, bounced: true }, base = { person: p, cycle, channel: seq.channel, route: seq.route }, sent = [], mail = seq.channel === "email" && ["cold", "named"].includes(seq.route);
        if (["existing", "introduction"].includes(seq.route)) touched.push({ person: p, day, by: null });
        for (let f = 0; f <= many(0, 2); f++) { const delivery = seq.channel === "email" && some(0.15) ? "bounced" : "sent"; if (delivery === "sent") seq.bounced = false; const { a } = await d.save([add("attempt", { ...base, step: f ? "follow_up" : truth.some((s) => s.person === p) ? "fresh" : "first", day, delivery, ...(f && !(gaps && some(0.5)) && { follows: sent[0] }) }, "a")], day); sent.push(a); day = shift(day, many(3, 9)); }
        if (!seq.bounced && some(0.4)) { const known = some(0.85), kind = some(0.8) ? "personal" : "automatic"; await d.save([add("reply", { person: p, kind, day, attempt: known ? pick(sent) : null })], day); if (kind === "personal") { touched.push({ person: p, day, by: known && mail ? seq : null }); if (known) seq.replied = true; } day = shift(day, 1); }
        // What truly led to each chat is written down, or left as unclear. It is never guessed.
        for (let t = many(0, 2); t > 0; t--) if (some(0.45)) { const cause = pick(seq.bounced ? ["introduction", "in_person", "existing", "unclear"] : ["mine", "mine", "introduction", "in_person", "existing", "unclear"]), state = some(0.85) ? "done" : "canceled", purpose = some(0.85) ? "networking" : "interview"; await d.save([add("meeting", { purpose, state, day, came_from: cause !== "mine" ? cause : seq.channel, attempt: cause === "mine" ? pick(sent) : null }, "m"), add("meeting_person", { meeting: "@m", person: p })], day); if (state === "done" && purpose === "networking") { touched.push({ person: p, day, by: cause === "mine" && mail ? seq : null }); if (cause === "mine") seq.met = true; } day = shift(day, many(1, 12)); }
        seq.first = sent[0]; truth.push(seq);
      }
      // Conversations overlap. A late follow-up goes back to an earlier one after another has begun, and is answered.
      const open = truth.filter((s) => s.person === p && s.cycle === cycle && s.channel === "email");
      if (open.length > 1 && some(0.6)) {
        const seq = pick(open), mail = ["cold", "named"].includes(seq.route), { a } = await d.save([add("attempt", { person: p, cycle, channel: "email", route: seq.route, step: "follow_up", day, delivery: "sent", ...(!gaps && { follows: seq.first }) }, "a")], day);
        seq.bounced = false; day = shift(day, 2); await d.save([add("reply", { person: p, kind: "personal", day, attempt: a })], day); touched.push({ person: p, day, by: mail ? seq : null }); seq.replied = true;
        if (some(0.5)) { day = shift(day, 4); const { m } = await d.save([add("meeting", { purpose: "networking", state: "done", day, came_from: "email", attempt: a }, "m"), add("meeting_person", { meeting: "@m", person: p })], day); assert.ok(m); touched.push({ person: p, day, by: mail ? seq : null }); seq.met = true; }
      }
    }
  }
  // Cold or named email, to someone he had no contact with yet, except through the same cycle's own emails.
  const cold = truth.filter((s) => s.channel === "email" && ["cold", "named"].includes(s.route)), fresh = (s) => !touched.some((c) => c.person === s.person && c.day < s.day && c.by?.cycle !== s.cycle);
  return { b: d.book(), c1, c2, mine: cold.filter(fresh), warm: cold.filter((s) => !fresh(s)) };
}
const byPerson = (l) => [...Map.groupBy(l, (s) => s.person + s.cycle).values()], tally = (l) => { const v = byPerson(l); return [v.length, v.filter((x) => x.some((s) => s.replied)).length, v.filter((x) => x.some((s) => s.met)).length, v.filter((x) => x.every((s) => s.bounced)).length]; }, got = (o) => [o.n, o.replied, o.met, o.bounced];
await test("T1 outreach numbers match the known truth over 40 invented seasons", async () => {
  let checked = 0, left = 0;
  for (let n = 0; n < 40; n++) {
    const { b, c1, c2, mine, warm } = await season(desk(), n, { gaps: false });
    for (const cycle of [undefined, c1, c2]) { const here = (s) => !cycle || s.cycle === cycle, l = mine.filter(here), o = outreach(b, { cycle, group: (_, s) => s.route }); assert.deepEqual(got(o), tally(l), `season ${n}`); for (const route of ["cold", "named"]) assert.deepEqual(got(o.groups.find((g) => g.name === route) ?? { n: 0, replied: 0, met: 0, bounced: 0 }), tally(l.filter((s) => s.route === route)), `season ${n} ${route}`); assert.deepEqual(o.known.toSorted(), [...new Set(warm.filter(here).map((s) => s.person))].sort(), `season ${n}: who he already knew`); left += o.known.length; checked++; }
  }
  assert.equal(checked, 120); assert.ok(left > 200, "the seasons include emails to people he already knew");
});
await test("T1b with half the follow-ups not linked, nothing is credited that did not happen, and every gap is listed", async () => {
  let credited = 0, listed = 0;
  for (let n = 0; n < 40; n++) {
    const { b, c1, c2, mine } = await season(desk(), n, { gaps: true });
    for (const cycle of [c1, c2]) for (const k of ["replied", "met"]) {
      const o = outreach(b, { cycle }), truly = new Set(mine.filter((s) => s.cycle === cycle && s[k]).map((s) => s.person));
      for (const person of o.who[k]) assert.ok(truly.has(person), `season ${n}: ${person} never ${k} because of a cold or named email that cycle`);
      for (const person of truly) if (!o.who[k].includes(person)) { assert.ok(o.unclear.includes(person) || o.known.includes(person), `season ${n}: ${person} ${k}, is not credited and is not listed either`); listed++; } else credited++;
    }
  }
  assert.ok(credited > 100 && listed > 0, `${credited} credited, ${listed} listed`); console.log(`  incomplete records: ${credited} replies and chats credited, ${listed} listed as unclear, 0 wrong`);
});

await test("T2 interview numbers never exceed what was recorded, over 600 invented applications", async () => {
  for (let season = 0; season < 20; season++) {
    const d = desk(), { f } = await d.save([add("firm", { name: "Fictional Partners", kind: "bank" }, "f")], "2026-08-01"), truth = [];
    for (let i = 0; i < 30; i++) {
      const { r, a } = await d.save([add("role", { firm: f, name: `Analyst ${i}`, kind: "job", eligible: "yes" }, "r"), add("application", { role: "@r", route: "cold" }, "a"), add("stage", { application: "@a", stage: "submitted", day: "2026-09-01", state: "done", certainty: "confirmed" })], "2026-09-01"), t = { a, done: new Set(["submitted"]), ahead: new Set(), end: null }; let day = "2026-09-10"; assert.ok(r);
      const step = async (stage, set = {}) => { await d.save([add("stage", { application: a, stage, day, state: "done", certainty: "confirmed", ...set })], "2026-12-01"); day = shift(day, many(2, 9)); };
      if (some(0.3)) await step("assessment"); if (some(0.15)) await step("case");
      for (const round of ["first", "second", "final"]) { if (some(0.35)) continue; if (some(0.45)) break; const u = rnd(); if (u < 0.12) await step("interview", { round, state: "canceled" }); else if (u < 0.2) await step("interview", { round, certainty: "inferred" }); else if (u < 0.35) { await step("interview", { round, state: "scheduled", day: shift("2026-12-05", many(0, 20)) }); t.ahead.add(round); break; } else { await step("interview", { round }); t.done.add(round); } }
      if (!t.ahead.size) { const end = rnd(); if (end < 0.12) { await step("offer"); t.done.add("offer"); } else if (end < 0.4) { await step("rejected"); t.end = "rejected"; } else if (end < 0.5) { await step("withdrawn"); t.end = "withdrawn"; } }
      truth.push(t);
    }
    const p = progress(d.book()), order = ["submitted", "first", "second", "final", "offer"], top = (t) => Math.max(...[...t.done, ...t.ahead].map((x) => order.indexOf(x)));
    assert.equal(p.total, 30); assert.equal(p.steps.reduce((n, s) => n + s.furthest, 0), 30, "each application is in one furthest group");
    for (const [i, code] of order.entries()) { const s = p.steps.find((x) => x.code === code), here = truth.filter((t) => t.done.has(code)); assert.equal(s.count, here.length, code); assert.equal(s.ahead, truth.filter((t) => t.ahead.has(code)).length, code + " ahead"); assert.equal(s.furthest, truth.filter((t) => top(t) === i).length, code + " furthest"); assert.equal(s.next, here.filter((t) => top(t) > i).length, code + " next"); assert.equal(s.withdrew, here.filter((t) => top(t) === i && t.end === "withdrawn").length, code + " withdrew"); assert.equal(s.settled + s.withdrew + s.waiting, s.count, code + " adds up"); }
  }
});

await test("T3 a role that contradicts any given fact is never matched, over 4,000 invented questions", async () => {
  const OFFICES = ["New York", "Chicago", "Houston", null], TEAMS = ["Healthcare", "Restructuring", "Technology", null], NAMES = ["Investment Banking Summer Analyst", "Credit Summer Analyst", "Markets Summer Analyst"], FIRMS = ["Quarrystone Bank", "Penhallow Partners", "Tidewell Group"]; let yes = 0, no = 0, unclear = 0;
  for (let k = 0; k < 40; k++) {
    const d = desk(), { c1, c2 } = await d.save([add("cycle", { name: "Summer 2027", kind: "summer", active: 0 }, "c1"), add("cycle", { name: "Summer 2028", kind: "summer", active: 1 }, "c2")], "2025-08-01"), roles = []; let number = 1000 * (k + 1);
    for (const firm of FIRMS) { const { f } = await d.save([add("firm", { name: firm, kind: "bank" }, "f")], "2025-08-01"); for (let i = many(1, 5); i > 0; i--) { const r = { firm, name: pick(NAMES), office: pick(OFFICES), team: pick(TEAMS), requisition: some(0.6) ? `REQ-${++number}` : null, year: pick(["2027", "2028", "2028"]), sent: some(0.7) }, got = await d.save([add("role", { firm: f, name: r.name, office: r.office, team: r.team, requisition: r.requisition, cycle: r.year === "2027" ? c1 : c2, kind: "job", eligible: "yes" }, "r", { sure: true })], "2025-08-02"); if (r.sent) await d.save([add("application", { role: got.r, route: "cold" }, "a"), add("stage", { application: "@a", stage: "submitted", day: "2026-09-01", state: "done", certainty: "confirmed" })], "2026-09-01"); roles.push({ ...r, id: got.r }); } }
    const b = d.book();
    for (let q = 0; q < 100; q++) {
      const t = pick(roles), ask = { firm: t.firm }; if (some(0.7)) ask.role = some(0.8) ? t.name : pick(NAMES); if (some(0.6)) ask.office = (some(0.6) && t.office) || pick(OFFICES.slice(0, 3)); if (some(0.5)) ask.team = (some(0.6) && t.team) || pick(TEAMS.slice(0, 3)); if (some(0.4)) ask.requisition = (some(0.6) && t.requisition) || `REQ-${pick([999, number, number - 1])}`; if (some(0.4)) ask.cycle = pick(["2027", "2028", t.year]);
      const given = [["role", "name"], ["office", "office"], ["team", "team"], ["requisition", "requisition"], ["cycle", "year"]].filter(([x]) => ask[x]), against = (r) => given.some(([x, y]) => r[y] && r[y] !== ask[x]), missing = (r) => given.some(([x, y]) => !r[y]), here = roles.filter((r) => r.firm === t.firm);
      for (const m of matchRoles(b, ask).list) { const r = roles.find((x) => x.id === m.role); if (["exact", "firm"].includes(m.match)) assert.ok(!against(r) && r.firm === ask.firm && (!missing(r) || (ask.requisition && r.requisition === ask.requisition)), JSON.stringify([ask, r, m])); if (r.firm === ask.firm && !against(r) && !missing(r)) assert.ok(["exact", "firm"].includes(m.match), JSON.stringify([ask, r, m])); }
      const a = applied(b, ask).answer, fits = here.filter((r) => r.sent && !against(r) && !missing(r)); if (fits.length) assert.equal(a, "yes", JSON.stringify(ask)); if (!here.some((r) => r.sent && !against(r)) && !roles.some((r) => r.sent && ask.requisition && r.requisition === ask.requisition)) assert.equal(a, "no", JSON.stringify(ask)); if (a === "yes") { yes++; assert.ok(here.some((r) => r.sent && !against(r))); } else a === "no" ? no++ : unclear++;
    }
  }
  console.log(`  4,000 questions: ${yes} yes, ${no} no, ${unclear} needing a check`);
});
await test("T5 a saved role is always found by its own name, whatever words the name is made of", async () => {
  const FRONT = ["", "2028 ", "Sophomore ", "Global ", "Women in Finance "], GROUP = ["Investment Banking", "Credit", "Markets", "Restructuring", "Finance Rotation", "Leadership", "Explore", ""], END = ["Summer Analyst", "Summer Analyst Program", "Internship Program", "Program", "Analyst-Associate Program", "Academy Internship", "Fellowship", "Summit", "Insight Day", "Info Session", "Summer Intern", "Career Fair for Summer Internships", "Summer Analyst, coffee chat", "Pre-Internship Programs"], FIRMS = ["Quarrystone", "Penhallow Partners", "Tidewell Capital Management", "Credit Harbor Group"];
  // "Credit" alone could be a group, so at Credit Harbor it may be a reason to ask.
  const swap = { "the firm in front": (n, f) => `${f} ${n}`, "the firm behind": (n, f) => `${n} at ${f}`, "one word of the firm in front": (n, f) => `${f.split(" ")[0]} ${n}`, "capital letters": (n) => n.toUpperCase(), "a year in front": (n) => (/^2028/.test(n) ? n : "2028 " + n) }; let asked = 0, near = 0;
  for (let k = 0; k < 40; k++) {
    const d = desk(), { c } = await d.save([add("cycle", { name: "Summer 2028", kind: "summer", active: 1 }, "c")], "2026-08-01"), roles = [];
    for (const firm of FIRMS) { const { f } = await d.save([add("firm", { name: firm, kind: "bank" }, "f")], "2026-08-01"); for (let i = many(2, 5); i > 0; i--) { const name = `${pick(FRONT)}${pick(GROUP)} ${pick(END)}`.replace(/\s+/g, " ").trim(), kind = pick(["job", "job", "job", "program", "event"]); if (roles.some((r) => r.firm === firm && r.name === name)) continue; const { r } = await d.save([add("role", { firm: f, name, kind, cycle: c, eligible: "yes", office: pick(["New York", null]) }, "r", { sure: true })], "2026-08-02"), sent = some(0.8); if (sent) await d.save([add("application", { role: r, route: "cold" }, "a"), add("stage", { application: "@a", stage: "submitted", day: "2026-09-01", state: "done", certainty: "confirmed" })], "2026-09-01"); roles.push({ id: r, firm, name, kind, sent }); } }
    const b = d.book(), found = (ask, r) => { const a = applied(b, ask), m = a.records.find((x) => x.role === r.id); return { answer: a.answer, match: m?.match, why: m?.why }; };
    for (const r of roles) {
      const own = found({ firm: r.firm, role: r.name }, r); assert.ok(["exact", "firm"].includes(own.match), JSON.stringify([r, own])); if (r.sent) assert.equal(own.answer, "yes", JSON.stringify([r, own])); asked++;
      for (const [how, f] of Object.entries(swap)) { const role = f(r.name, r.firm), got = found({ firm: r.firm, role }, r), group = how === "one word of the firm in front" && /^Credit/.test(r.firm); assert.ok(group ? !(r.sent && got.answer === "no") : ["exact", "firm"].includes(got.match), `${how}: ${JSON.stringify([role, r, got])}`); asked++; }
      // Leaving "Program" out, or adding it, may be a reason to ask. It is never a reason to say no.
      for (const role of [/program/i.test(r.name) ? r.name.replace(/\s*programs?/i, "").trim() : null, /program|summit|day|session|fair|chat/i.test(r.name) ? null : r.name + " Program"].filter(Boolean)) { const got = found({ firm: r.firm, role }, r); if (r.sent) assert.notEqual(got.answer, "no", JSON.stringify([role, r, got])); near++; }
      // A summit or a coffee chat is not the job, however alike the titles are.
      if (r.kind === "job" && !/summit|insight|session|fair|chat/i.test(r.name)) for (const more of ["Summit", "Coffee Chat", "Insight Day"]) assert.ok(!["exact", "firm"].includes(found({ firm: r.firm, role: `${r.name.replace(/ (summer )?(analyst|intern|internship|program|fellowship|academy).*$/i, "")} ${more}` }, r).match), JSON.stringify([r, more]));
    }
  }
  console.log(`  ${asked} questions in a role's own words and ${near} with "Program" added or left out: none answered with a wrong no`);
});
await test("T4 an assistant's news never lands on the wrong application, over 360 invented messages", async () => {
  const w = await world(); let right = 0, asked = 0, other = 0, added = 0;
  for (let season = 0; season < 9; season++) {
    await w.wipe(); const { now } = await w.cycles(), roles = [], today = w.today = (await w.call("today", {})).data.as_of; let n = 100;
    for (const firm of ["Quarrystone Bank", "Penhallow Partners"]) { const f = await w.firm(firm); for (let i = many(2, 4); i > 0; i--) { const r = { firm, role: pick(["Investment Banking Summer Analyst", "Credit Summer Analyst", "Markets Summer Analyst Program"]), office: pick(["New York", "Chicago", "Houston"]), team: pick(["Healthcare", "Restructuring", null]), requisition: some(0.7) ? `REQ-${++n}` : null, applied: some(0.8) }; const got = await w.save([add("role", { firm: f, name: r.role, office: r.office, team: r.team, requisition: r.requisition, cycle: now, kind: "job", eligible: "yes" }, "r", { sure: true })]); r.id = got.r; if (r.applied) r.app = await w.apply(got.r, [["submitted", shift(today, -60)]]); roles.push(r); } }
    for (let k = 0; k < 40; k++) {
      // Two in three messages are about a saved role. The rest are about one that is not saved, and differ from every saved role in a stated fact.
      const mine = some(0.67), t = mine ? pick(roles) : { firm: pick(roles).firm, role: pick(["Investment Banking Summer Analyst", "Credit Summer Analyst", "Markets Summer Analyst Program"]), office: "Boston", requisition: some(0.5) ? "REQ-999" : null }, args = { firm: t.firm, stage: pick(["receipt", "assessment", "interview", "rejected"]), day: shift(today, -many(1, 40)), text: "Message " + k };
      if (args.stage === "interview") args.round = pick(["first", "second", "final"]); if (some(0.8)) args.role = t.role; if (!mine || some(0.6)) args.office = t.office; if (t.team && some(0.5)) args.team = t.team; if (t.requisition && some(0.5)) args.requisition = t.requisition;
      const before = (await w.rows()).stage.length, r = await w.log(args, pick(["claude", "chatgpt"])), all = await w.rows(), fresh = all.stage.slice(before);
      if (r.new_role) {
        // A receipt in full words, at a firm where every saved role has another name, is a new application.
        assert.ok(!mine && args.stage === "receipt" && args.role, "only a receipt for a role nobody saved: " + JSON.stringify([args, r])); assert.ok(!roles.some((x) => x.firm === args.firm && x.role === args.role), "never beside a role of the same name: " + JSON.stringify(args));
        const made = all.role.at(-1); assert.deepEqual([made.name, made.office, made.requisition], [args.role, args.office, args.requisition ?? null]); roles.push({ firm: args.firm, role: args.role, office: args.office, team: null, requisition: args.requisition ?? null, applied: true, id: made.id, app: all.application.at(-1).id, late: true }); added++;
      } else if (r.saved) { const hit = roles.find((x) => x.id === r.matched.record); assert.ok(mine || hit.late, "saved news about a role that is not in the CRM: " + JSON.stringify([args, r])); for (const f of ["office", "team", "requisition", "role"]) if (args[f]) assert.equal(hit[f], args[f], JSON.stringify([args, hit])); assert.equal(roles.filter((x) => x.firm === args.firm && ["role", "office", "team", "requisition"].every((f) => !args[f] || x[f] === args[f])).length, 1, "more than one role fitted " + JSON.stringify(args)); if (mine) assert.equal(hit.id, t.id); right++; } else { assert.equal(fresh.length, 0, "nothing may be saved while it is unclear"); r.asked ? asked++ : other++; }
    }
    const all = await w.rows(), keys = all.question.map((q) => q.about).filter(Boolean); assert.equal(new Set(keys).size, keys.length, "no event is asked about twice");
  }
  console.log(`  360 messages: ${right} saved to the right application, ${added} new ones added, ${asked} asked about, ${other} already recorded or unknown`); await w.mf.dispose();
});
report("truth"); process.exit();
