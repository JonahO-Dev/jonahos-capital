// What to know before talking to someone, worked out from the records and nothing else.
import { STAGES, say, sure } from "./model.js";
import { gap, live, roleName, shortDate, stagesOf } from "./views.js";
import { family } from "./network.js";

const list = (l) => (l.length < 3 ? l.join(" and ") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const TALK = ["networking", "mentoring", "peer"], times = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
export const seatsOf = (b, id) => b.where("meeting_person", "person", id).map((w) => b.get("meeting", w.meeting)).filter(Boolean).sort((x, y) => x.day.localeCompare(y.day));
// What was written down about one chat. A note saved on its own, such as a row typed in the Sheet,
// belongs to the only chat with that person on that day. An older note is never passed off as this one.
export const notesOf = (b, m, who = b.where("meeting_person", "meeting", m.id).map((w) => w.person)) => [
  ...b.where("note", "meeting", m.id),
  ...[who].flat().flatMap((id) => (m.state === "done" && m.dated !== "by" && seatsOf(b, id).filter((x) => x.state === "done" && x.day === m.day).length === 1 ? b.where("note", "person", id).filter((n) => !n.meeting && n.day === m.day) : [])),
];
export const gist = (b, m, id) => { const said = notesOf(b, m, id).filter((n) => n.kind === "conversation"); return said.find((n) => n.person === id) ?? said[0] ?? null; };

// Why the relationship is rated the way it is, in words he can check.
export function strengthWhy(b, id, today) {
  const p = b.get("person", id), talks = seatsOf(b, id).filter((m) => m.state === "done" && TALK.includes(m.purpose)), groups = seatsOf(b, id).filter((m) => m.state === "done" && m.purpose === "event"), interviews = seatsOf(b, id).filter((m) => m.state === "done" && m.purpose === "interview");
  const replies = b.where("reply", "person", id).filter((r) => r.kind === "personal"), sent = b.where("attempt", "person", id).filter((a) => a.delivery !== "bounced"), given = b.where("intro", "giver", id).filter((i) => ["named", "made"].includes(i.state)), help = b.where("support", "person", id);
  const out = [];
  if (talks.length) out.push(`You talked ${times(talks.length)}, most recently ${talks.at(-1).dated === "by" ? "before " : "on "}${shortDate(talks.at(-1).day, true)}.`);
  if (interviews.length) out.push(`They interviewed you on ${shortDate(interviews.at(-1).day, true)}, which is not counted as networking.`);
  if (groups.length) out.push(`You were in the same group session on ${shortDate(groups.at(-1).day, true)}.`);
  if (replies.length) out.push(`They wrote to you ${times(replies.length)}.`);
  if (sent.length && !replies.length && !talks.length) out.push(`You wrote ${times(sent.length)} and have not heard back.`);
  if (given.length) out.push(`They pointed you to ${list(given.map((i) => b.get("person", i.other)?.name ?? i.other_name))}.`);
  for (const h of help) out.push(`${say(h.kind, "support")}${h.day ? ` on ${shortDate(h.day, true)}` : ""}.`);
  const shows = talks.length > 1 || (talks.length && (replies.length > 1 || given.length || help.length)) ? "warm" : talks.length || replies.length ? "responded" : sent.length ? "contacted" : "prospect", order = ["prospect", "contacted", "responded", "warm", "strong"];
  if (order.indexOf(p.strength) > order.indexOf(shows) && ["warm", "strong"].includes(p.strength)) out.push(`You rated this ${say(p.strength).toLowerCase()}. That is your judgement, and more than the saved messages show.`);
  if (p.last_day && gap(p.last_day, today) > 60 && ["warm", "strong"].includes(p.strength)) out.push(`It has been ${gap(p.last_day, today)} days.`);
  return out;
}

// His own news since they last spoke, best first: one line for each application, with the furthest
// step it reached. These are the things worth telling them. How an application ended is news only
// at their own firm, or one that belongs with it. Once it has ended, a round that was still ahead
// there is not.
const NEWS = ["accepted", "offer", "rejected", "withdrawn", "expired", "interview", "selected", "submitted"], OWN = ["rejected", "withdrawn", "expired", "submitted"];
export function news(b, id) {
  const p = b.get("person", id), since = p.last_day ?? "", best = new Map(), home = new Set(p.firm ? family(b, p.firm) : []);
  for (const s of b.all("stage")) if (s.day > since && sure(s) && s.dated !== "by" && s.state !== "canceled" && NEWS.includes(s.stage)) {
    const app = b.get("application", s.application), role = b.get("role", app?.role), here = home.has(role?.firm), on = live(app), rank = NEWS.indexOf(s.stage), had = best.get(s.application);
    if (!role || role.kind === "event" || (OWN.includes(s.stage) && !here) || (!on && (s.stage === "submitted" || s.state !== "done"))) continue;
    if (had && (had.rank < rank || (had.rank === rank && had.day > s.day))) continue;
    const step = say(s.round ?? "interview"), twin = role.office && b.where("role", "firm", role.firm).some((r) => r.id !== role.id && r.name === role.name && r.office !== role.office);
    const did = s.stage === "interview" ? `${s.state === "invited" ? `Invited to a ${step.toLowerCase()}` : step + (s.state === "scheduled" ? " booked" : "")} with` : s.stage === "submitted" ? "You applied to" : `${STAGES[s.stage].say}${s.stage === "offer" && !on ? ", no longer open" : ""}:`;
    best.set(s.application, { id: s.application, day: s.day, here, rank, sent: s.stage === "submitted", stage: s.stage, what: `${did} ${roleName(b, role)}${twin ? ` (${role.office})` : ""}` });
  }
  return [...best.values()].sort((x, y) => y.here - x.here || x.rank - y.rank || y.day.localeCompare(x.day)).slice(0, 4);
}

// One page before a call: the last talk, what to bring up, what to ask, and what is still open.
export function prepare(b, id, today) {
  const p = b.get("person", id), notes = [...b.where("note", "person", id)].sort((x, y) => (y.day ?? "").localeCompare(x.day ?? "")), of = (...k) => notes.filter((n) => k.includes(n.kind)), seats = seatsOf(b, id), last = seats.filter((m) => m.state === "done" && m.purpose !== "event").at(-1), ahead = seats.find((m) => m.state === "scheduled" && b.day(m) >= today);
  const colleagues = p.firm ? b.where("person", "firm", p.firm).filter((x) => x.id !== id) : [], given = b.where("intro", "giver", id), got = b.where("intro", "other", id);
  return {
    ahead, last, last_note: last ? gist(b, last, id) : null, remember: p.remember,
    // Something to bring up is spent once they have talked again, unless it was written down since.
    bring: [...of("next").filter((n) => !last || !n.day || n.day >= last.day).map((n) => ({ note: n.id, text: n.body })), ...given.filter((i) => ["offered", "asked"].includes(i.state)).map((i) => ({ text: `${i.state === "offered" ? "They offered to introduce you to" : "You asked to meet"} ${b.get("person", i.other)?.name ?? i.other_name} on ${shortDate(i.day)}. Nothing says it happened.` })), ...given.filter((i) => ["named", "made"].includes(i.state) && i.other).map((i) => ({ text: `They pointed you to ${b.get("person", i.other)?.name}. ${b.where("meeting_person", "person", i.other).some((w) => b.get("meeting", w.meeting)?.state === "done") ? "You have talked since, so say how it went." : b.where("attempt", "person", i.other).some((a) => a.day >= i.day) ? "You wrote to them." : "You have not written to them yet."}` }))],
    asked: [...of("asked").map((n) => ({ who: null, day: n.day, text: n.body })), ...colleagues.flatMap((x) => b.where("note", "person", x.id).filter((n) => n.kind === "asked").map((n) => ({ who: x.name, day: n.day, text: n.body })))],
    advice: of("advice"), personal: of("personal"), news: news(b, id), promises: b.where("promise", "person", id).filter((x) => x.state === "open"),
    came: got.map((i) => ({ name: b.get("person", i.giver)?.name, id: i.giver, state: i.state, day: i.made_day ?? i.day })), why: strengthWhy(b, id, today),
    roles: p.firm ? b.where("role", "firm", p.firm).map((r) => ({ r, a: b.where("application", "role", r.id)[0] })).filter((x) => x.a && stagesOf(b, x.a.id).length) : [],
  };
}
