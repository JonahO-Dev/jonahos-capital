// What the numbers mean. Each one comes with the records behind it, and a group smaller than
// ENOUGH is shown as a count, never as a rate.
import { STAGES, sure } from "./model.js";
import { applicationFor, live, outreach, sequences, stagesOf, wasSent } from "./views.js";

const EMAIL = (s) => s.channel === "email" && ["cold", "named"].includes(s.route);
// Which message was answered. Everyone counts once in each step they reached: one email, a second, a third.
export function followUps(b, { cycle } = {}) {
  const seq = sequences(b), counted = new Set(outreach(b, { cycle }).people), steps = [];
  for (const id of counted) {
    const mine = seq.list.filter((s) => s.person === id && EMAIL(s) && (!cycle || s.cycle === cycle)), sent = mine.flatMap((s) => s.messages).sort((x, y) => x.day.localeCompare(y.day) || x.id.localeCompare(y.id));
    // The same day again is one try, such as a corrected address.
    const tries = []; for (const a of sent) (tries.at(-1)?.day === a.day ? tries.at(-1).ids : tries[tries.push({ day: a.day, ids: [] }) - 1].ids).push(a.id);
    const hit = b.where("reply", "person", id).filter((r) => r.kind === "personal").map((r) => tries.findIndex((t) => t.ids.includes(r.attempt))).filter((i) => i >= 0).sort((x, y) => x - y)[0];
    tries.forEach((_, i) => { if (hit !== undefined && i > hit) return; (steps[i] ??= { n: i + 1, sent: [], answered: [] }).sent.push(id); if (hit === i) steps[i].answered.push(id); });
  }
  return steps.filter(Boolean);
}
// How an email conversation began, beside how often it was answered and led to a chat. Cold and
// named emails are taken from the count above, so the two can never disagree. Everyone is in one row.
export function warmth(b, { cycle } = {}) {
  const mail = outreach(b, { cycle, group: (p, s) => (s.loose ? "unclear" : s.route) }), { list, of } = sequences(b), rows = {}, counted = new Set(mail.people);
  for (const g of mail.groups) rows[g.name] = { people: [...g.people], replied: [...g.who.replied], met: [...g.who.met] };
  const rest = new Map();
  for (const s of list) if (s.channel === "email" && !["cold", "named"].includes(s.route) && !s.loose && !counted.has(s.person) && (!cycle || s.cycle === cycle)) {
    const r = rest.get(s.person) ?? rest.set(s.person, { route: s.route, replied: false, met: false }).get(s.person);
    r.replied ||= b.where("reply", "person", s.person).some((x) => x.kind === "personal" && of(x.attempt) === s);
    r.met ||= b.where("meeting_person", "person", s.person).some((w) => { const m = b.get("meeting", w.meeting); return m?.state === "done" && m.purpose !== "interview" && of(m.attempt) === s; });
  }
  for (const [id, r] of rest) { const row = (rows[r.route] ??= { people: [], replied: [], met: [] }); row.people.push(id); if (r.replied) row.replied.push(id); if (r.met) row.met.push(id); }
  return ["cold", "named", "event", "introduction", "existing", "unclear"].filter((k) => rows[k]).map((k) => ({ route: k, ...rows[k] }));
}

const result = (b, a) => { const s = stagesOf(b, a.id).filter((x) => sure(x) && x.state !== "canceled"), end = s.filter((x) => STAGES[x.stage].end).at(-1)?.stage; return { talked: s.some((x) => x.stage === "interview" && x.state === "done"), ahead: live(a) && s.some((x) => x.stage === "interview" && x.state !== "done"), offer: s.some((x) => ["offer", "accepted", "declined"].includes(x.stage)), rejected: end === "rejected", closed: ["withdrawn", "expired"].includes(end), waiting: live(a) && !s.some((x) => x.stage === "offer") }; };
const sentJobs = (b, cycle) => b.all("application").filter((a) => { const r = b.get("role", a.role); return r?.kind === "job" && (!cycle || r.cycle === cycle) && wasSent(a); });
const tally = (b, list) => { const r = list.map((a) => [a.id, result(b, a)]), pick = (k) => r.filter(([, x]) => x[k]).map(([i]) => i); return { sent: list.map((a) => a.id), interview: r.filter(([, x]) => x.talked || x.ahead).map(([i]) => i), offer: pick("offer"), rejected: pick("rejected"), closed: pick("closed"), waiting: pick("waiting") }; };
export const compareApps = (b, { cycle, by }) => { const g = {}; for (const a of sentJobs(b, cycle)) (g[by(b.get("role", a.role), b) ?? "Not saved"] ??= []).push(a); return Object.entries(g).map(([name, l]) => ({ name, ...tally(b, l) })).sort((x, y) => y.sent.length - x.sent.length || x.name.localeCompare(y.name)); };

// Did he already know someone there on the day he applied? What happened next stands beside it.
// This shows two things side by side. It does not show that one caused the other.
export function sideBySide(b, { cycle } = {}) {
  const groups = { talked: [], replied: [], none: [], undated: [] };
  for (const a of sentJobs(b, cycle)) {
    const role = b.get("role", a.role), firm = b.get("firm", role.firm), ids = new Set([role.firm, firm?.parent, ...b.where("firm", "parent", role.firm).map((f) => f.id)].filter(Boolean)), people = [...ids].flatMap((i) => b.where("person", "firm", i));
    if (!a.sent_day || stagesOf(b, a.id).find((s) => s.stage === "submitted")?.dated === "by") { groups.undated.push(a); continue; }
    const talked = people.some((p) => b.where("meeting_person", "person", p.id).some((w) => { const m = b.get("meeting", w.meeting); return m?.state === "done" && ["networking", "mentoring", "peer"].includes(m.purpose) && m.day <= a.sent_day; })), wrote = people.some((p) => b.where("reply", "person", p.id).some((r) => r.kind === "personal" && r.day <= a.sent_day));
    groups[talked ? "talked" : wrote ? "replied" : "none"].push(a);
  }
  return Object.entries(groups).map(([code, l]) => ({ code, ...tally(b, l) }));
}
export { applicationFor };
