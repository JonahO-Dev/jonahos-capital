// Keeping in touch: who to write to, why now, and what to say. Every line comes from a record he can
// open. Nobody gets a score. When there is no real reason to write yet, it says so.
import { EVERY, STAGES, plain, say, sure } from "./model.js";
import { gap, live, promises, roleName, shift, shortDate, source, stagesOf, thanks, when } from "./views.js";
import { LEVEL, family } from "./network.js";
import { gist, news, seatsOf } from "./people.js";

// His own rule, from the old workbook: every four to eight weeks, or when there is real news.
export const PACE = { strong: 6, warm: 8 };
const TALK = ["networking", "mentoring", "peer"], near = (p) => LEVEL[p.strength] >= 2;
// How long something stays worth telling, and how long an unanswered message is left alone.
const FRESH = 120, WAIT = 14, REST = 60;

export const planFor = (b, id) => b.where("keep", "person", id)[0] ?? null;
// The pace he chose for one person, or else the one for how close they are.
export function rhythm(b, p) {
  const code = planFor(b, p.id)?.every ?? null;
  return { code, set: !!code, weeks: code ? EVERY[code] : PACE[p.strength] ?? null };
}
export const paceWords = (r) => (r.code ? say(r.code, "keep") : r.weeks ? `Every ${r.weeks} weeks` : "No pace set");

// When they were last in touch, when he last heard from them, and what is still unanswered.
export const touch = (b, id) => b.once("touch" + id, () => {
  const p = b.get("person", id), replies = b.where("reply", "person", id), lost = new Set(replies.filter((r) => r.kind === "bounce").map((r) => r.attempt));
  const sent = b.where("attempt", "person", id).filter((a) => a.delivery !== "bounced" && !lost.has(a.id)).map((a) => a.day).sort();
  const heard = [...replies.filter((r) => r.kind === "personal").map((r) => r.day), ...seatsOf(b, id).filter((m) => m.state === "done" && !["event", "program"].includes(m.purpose)).map((m) => m.day), ...b.where("note", "person", id).filter((n) => n.kind === "conversation" && n.day).map((n) => n.day)].sort().at(-1) ?? null;
  return { mine: sent.at(-1) ?? null, heard, last: [p?.last_day, heard, sent.at(-1)].filter(Boolean).sort().at(-1) ?? null, quiet: sent.filter((d) => d > (heard ?? "")).length };
});

// Whether now is a good moment, by his own outreach rules: nobody who said no, no third message
// without an answer, and time to answer the last one.
export function pace(b, id, today) {
  const p = b.get("person", id), k = planFor(b, id), t = touch(b, id), no = (words, from = null) => ({ ok: false, say: words, from });
  if (p.contact === "stop") return no("They asked for no more email, or you decided on it.");
  if (promises(b, today).owe.some((x) => x.id === id)) return { ok: true, say: "They wrote last and are waiting for your answer.", from: null };
  if (p.contact === "paused") return no("Outreach is paused.");
  if (k?.every === "never") return no("You chose to leave this one alone.");
  if (k?.not_before > today) return no(`You asked to wait until ${shortDate(k.not_before)}${k.wait ? `: ${k.wait}` : ""}.`, k.not_before);
  if (t.quiet >= 2 && !(near(p) && gap(t.mine, today) >= REST)) return no(`${t.quiet === 2 ? "Two" : t.quiet} messages without an answer. Leave the next word to them.`);
  if (t.quiet && gap(t.mine, today) < WAIT) return no(`You wrote ${when(t.mine, today)}. Give them until ${shortDate(shift(t.mine, WAIT))}.`, shift(t.mine, WAIT));
  return { ok: true, say: t.quiet ? `Your message of ${shortDate(t.mine)} was not answered. Write only with something new.` : t.last ? `You were last in touch ${when(t.last, today)}.` : "No message or chat with them is saved.", from: null };
}

// Reasons -------------------------------------------------------------------------
// The furthest an application has come since a day, in words for someone who helped with it.
const NEWS = { offer: "You got an offer", accepted: "You accepted the offer", declined: "You declined the offer", rejected: "You were turned down", withdrawn: "You withdrew", selected: "You were selected" };
function outcome(b, app, since) {
  const s = stagesOf(b, app).filter((x) => x.day > since && sure(x) && x.state !== "canceled" && (NEWS[x.stage] || x.stage === "interview")).at(-1);
  return s && { day: s.day, say: `${NEWS[s.stage] ?? `You reached the ${say(s.round ?? "interview").toLowerCase()}`} on ${shortDate(s.day)}` };
}
// Everyone with a hand in one application, and what they did.
export function helpers(b, app) {
  const a = b.get("application", app), role = b.get("role", a?.role), out = new Map(), add = (person, how, day) => { if (person && b.get("person", person) && !out.has(person)) out.set(person, { person, how, day: day ?? a.sent_day ?? "" }); };
  if (!role) return [];
  for (const h of b.where("support", "application", app)) if (h.kind !== "offered") add(h.person, say(h.kind, "support"), h.day);
  for (const m of b.where("meeting", "application", app)) if (m.state === "done" && TALK.includes(m.purpose)) for (const w of b.where("meeting_person", "meeting", m.id)) add(w.person, "Helped you prepare", m.day);
  for (const n of b.where("note", "application", app)) if (n.kind === "advice") add(n.person, "Gave you advice on it", n.day);
  for (const f of family(b, role.firm)) for (const p of b.where("person", "firm", f)) { const m = seatsOf(b, p.id).find((x) => x.state === "done" && TALK.includes(x.purpose)); if (m) add(p.id, `Talked with you at ${b.get("firm", f).name}`, m.day); }
  return [...out.values()];
}
const roleOf = (b, app) => b.get("role", b.get("application", app)?.role), atWork = (b, app) => { const r = roleOf(b, app); return !!r && r.kind !== "campus" && !["school", "program"].includes(b.get("firm", r.firm)?.kind); };
const loops = (b, today) => {
  const out = [], push = (person, id, day, words) => { if (b.get("person", person) && (touch(b, person).last ?? "") < day && gap(day, today) <= FRESH && gap(day, today) >= 0) out.push({ person, kind: "loop", id, day, say: words }); };
  // Whoever opened a door hears how it went. The first chat counts, so one update is enough.
  for (const i of b.all("intro")) if (["named", "made"].includes(i.state) && i.other) {
    const met = seatsOf(b, i.other).find((m) => m.state === "done" && TALK.includes(m.purpose) && m.day >= i.day);
    if (met) push(i.giver, i.id, met.day, `You talked with ${b.get("person", i.other)?.name} on ${shortDate(met.day)}. ${i.state === "made" ? "They introduced you" : "They gave you the name"}, and nothing says they heard how it went.`);
  }
  for (const app of new Set([...b.all("support"), ...b.all("meeting").filter((m) => m.state === "done" && TALK.includes(m.purpose)), ...b.all("note").filter((n) => n.kind === "advice")].map((x) => x.application).filter(Boolean))) for (const h of helpers(b, app)) {
    const end = !/^Talked/.test(h.how) && outcome(b, app, h.day);
    if (end) push(h.person, app, end.day, `${h.how}: ${roleName(b, b.get("role", b.get("application", app).role))}. ${end.say}.`);
  }
  // His own rule: tell the people he is close to at a firm within two days of applying there. A campus
  // job or a program is not something its staff need to be told.
  for (const p of b.all("person")) if (near(p) && p.contact === "open" && p.firm) {
    const here = news(b, p.id).filter((x) => x.here && atWork(b, x.id) && (x.sent ? gap(x.day, today) <= 21 : true)).sort((x, y) => y.day.localeCompare(x.day))[0];
    if (here) push(p.id, here.id, here.day, `${here.what}, ${shortDate(here.day)}. They work there, and nothing says they know.`);
  }
  return out;
};

// A day that returns every year falls on the next one, or on the one that has only just passed.
export function falls(m, today) {
  if (!m.yearly) return m.day;
  const on = (y) => { const d = `${y}${m.day.slice(4)}`; return d.endsWith("-02-29") && new Date(d + "T12:00:00Z").getUTCMonth() !== 1 ? `${y}-02-28` : d; }, y = +today.slice(0, 4), now = on(y);
  return now >= shift(today, -WAIT) ? now : on(y + 1);
}
// News at a firm concerns the people he is close to there.
export const concerns = (b, m) => (m.person ? [m.person] : m.firm ? b.where("person", "firm", m.firm).filter((p) => near(p) && p.contact === "open").map((p) => p.id) : []);
const theirs = (b, today) => b.all("moment").filter((m) => !m.spent).flatMap((m) => {
  const day = falls(m, today), n = gap(day, today);
  return n < -2 || n > 45 ? [] : concerns(b, m).filter((id) => (touch(b, id).last ?? "") < day).map((person) => ({ person, kind: "theirs", id: m.id, day, say: `${m.what}, ${shortDate(day)}.${sure(m) ? "" : " Not confirmed, so check first."}` }));
});

// What he could bring up, best first. A reason to write is not yet something to say. Of his own
// applications only a settled good one is offered here. An open offer, or a round at another firm, is
// for him to mention or not. "mine" marks what would be the same for everyone.
export function material(b, id, today) {
  const p = b.get("person", id), last = seatsOf(b, id).filter((m) => m.state === "done" && m.purpose !== "event").at(-1), out = [], push = (from, text, short) => { if (text && !out.some((x) => plain(x.text) === plain(text))) out.push({ from, text, ...(short && { mine: true, short }) }); };
  for (const n of [...b.where("note", "person", id)].filter((n) => n.kind === "next" && (!last || !n.day || n.day >= last.day)).sort((x, y) => (y.day ?? "").localeCompare(x.day ?? ""))) push("You meant to bring up", n.body);
  push("Your next step", p.next);
  for (const m of b.all("milestone")) if (m.state === "open" && !b.where("told", "milestone", m.id).some((t) => t.person === id) && (touch(b, id).last ?? "") <= m.day) push("Your news", m.line ?? m.name, m.name);
  for (const x of news(b, id).filter((x) => !x.here && x.stage === "accepted" && atWork(b, x.id) && gap(x.day, today) <= FRESH).slice(0, 2)) push("Your news", `${x.what}, ${shortDate(x.day)}`, x.what);
  return out;
}

const ORDER = ["reply", "thanks", "promise", "loop", "theirs", "step", "check", "due"], GROUP = { reply: "owed", thanks: "owed", promise: "owed", loop: "loop", theirs: "moment", step: "moment", check: "moment", due: "due" };
// Everyone there is a reason to write to now, once each, with every reason beside the name.
export const week = (b, today) => b.once("week" + today, () => {
  const p = promises(b, today), all = [
    ...p.owe.map((x) => ({ person: x.id, kind: "reply", id: x.reply, day: x.day, say: `They wrote on ${shortDate(x.day)} and are waiting for your answer.` })),
    ...thanks(b, today).map((x) => ({ person: x.person, kind: "thanks", id: x.id, day: x.day, say: `You ${x.purpose === "interview" ? "had an interview" : "talked"} on ${shortDate(x.day)}. Nothing says you thanked them.` })),
    ...p.mine.filter((x) => x.person && (x.follow ? gap(today, x.follow) <= 3 : gap(x.day, today) >= 10)).map((x) => ({ person: x.person, kind: "promise", id: x.id, day: x.follow ?? x.day, say: `You promised: ${x.what}${x.follow ? `, by ${shortDate(x.follow)}` : ""}.` })),
    ...loops(b, today), ...theirs(b, today),
    ...b.all("person").filter((x) => x.next && x.next_day && gap(today, x.next_day) <= 3).map((x) => ({ person: x.id, kind: "step", id: x.id, day: x.next_day, say: `You set ${shortDate(x.next_day)} for the next step.` })),
    ...p.theirs.filter((x) => x.person && x.late).map((x) => ({ person: x.person, kind: "check", id: x.id, day: x.follow, say: `They promised: ${x.what}. You meant to look at it on ${shortDate(x.follow)}.` })),
    ...keeping(b, today).filter((x) => x.state === "due").map((x) => ({ person: x.id, kind: "due", id: x.id, day: x.next, say: `${paceWords(x.rhythm)}. It has been ${gap(x.last, today)} days.` })),
  ], by = Map.groupBy(all, (x) => x.person), out = { owed: [], loop: [], moment: [], due: [], bare: [], held: [] };
  for (const [id, list] of by) {
    const who = b.get("person", id);
    if (!who || who.contact === "stop") continue;
    const why = list.sort((x, y) => ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind) || y.day.localeCompare(x.day)), ok = pace(b, id, today), top = why[0], words = material(b, id, today), one = { id, p: who, why, kind: top.kind, day: top.day, pace: ok, last: touch(b, id).last, say: words };
    // An answer, a thank-you and a promise are owed, whatever the pace. The rest waits for a good moment.
    if (!ok.ok && !(GROUP[top.kind] === "owed" && who.contact === "open")) out.held.push(one);
    else (top.kind === "due" && !words.length ? out.bare : out[GROUP[top.kind]]).push(one);
  }
  // Closest first. Then firms where something is in progress, then whoever has waited longest.
  const busy = (x) => +!!x.p.firm && +family(b, x.p.firm).some((f) => b.where("role", "firm", f).some((r) => r.kind === "job" && b.where("application", "role", r.id).some(live)));
  const close = (x, y) => LEVEL[y.p.strength] - LEVEL[x.p.strength] || busy(y) - busy(x) || (x.last ?? "").localeCompare(y.last ?? "") || x.id.localeCompare(y.id);
  out.owed.sort((x, y) => ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind) || x.day.localeCompare(y.day)); out.loop.sort(close); out.moment.sort((x, y) => x.day.localeCompare(y.day) || close(x, y)); out.due.sort(close); out.bare.sort(close); out.held.sort((x, y) => (x.pace.from ?? "9").localeCompare(y.pace.from ?? "9") || close(x, y));
  return { ...out, count: out.owed.length + out.loop.length + out.moment.length + out.due.length };
});
// The few to start with, in the order the groups are read.
export const first = (b, today, n = 5) => { const w = week(b, today); return [...w.owed, ...w.loop, ...w.moment, ...w.due].slice(0, n); };

// Everyone he is close to or made a plan for, and when they are next due.
export const keeping = (b, today) => b.once("keeping" + today, () => b.all("person").filter((p) => p.contact !== "stop" && (near(p) || planFor(b, p.id))).map((p) => {
  const plan = planFor(b, p.id), r = rhythm(b, p), last = touch(b, p.id).last, next = r.weeks && last ? shift(last, r.weeks * 7) : null, wait = plan?.not_before > today ? plan.not_before : null;
  const state = r.code === "never" ? "alone" : p.contact === "paused" ? "paused" : wait ? "wait" : r.code === "news" ? "news" : !next ? "open" : next <= today ? "due" : gap(today, next) <= 21 ? "soon" : "later";
  return { id: p.id, p, plan, rhythm: r, last, next: wait && (!next || wait > next) ? wait : next, state };
}).sort((x, y) => (x.next ?? "9").localeCompare(y.next ?? "9") || x.p.name.localeCompare(y.p.name)));

// His own news -------------------------------------------------------------------------
// Who should hear one piece of news: those who helped, then those who gave him a hand this year, then
// the people he is close to. Each person stands once, with the reason.
export function audience(b, m, today) {
  const seen = new Map(), since = shift(today, -365), told = new Map(b.where("told", "milestone", m.id).map((t) => [t.person, t]));
  const add = (group, person, how) => { const p = b.get("person", person); if (p && p.contact !== "stop" && !seen.has(person)) seen.set(person, { group, id: person, p, how, told: told.get(person) ?? null, spoke: (touch(b, person).last ?? "") >= m.day ? touch(b, person).last : null, paused: p.contact === "paused" }); };
  if (m.application) for (const h of helpers(b, m.application)) add("helped", h.person, `${h.how}${h.day ? `, ${shortDate(h.day)}` : ""}`);
  for (const h of b.all("support")) if ((h.day ?? "") >= since) add("hand", h.person, `${say(h.kind, "support")}, ${shortDate(h.day)}`);
  for (const i of b.all("intro")) if (["named", "made"].includes(i.state) && i.day >= since) add("hand", i.giver, `${i.state === "made" ? "Introduced you to" : "Pointed you to"} ${b.get("person", i.other)?.name ?? i.other_name}, ${shortDate(i.day)}`);
  for (const x of b.all("note")) if (x.kind === "advice" && x.person && (x.day ?? "") >= since) add("hand", x.person, `Gave you advice, ${shortDate(x.day)}`);
  for (const p of b.all("person")) if (near(p) || ["mentor", "advocate"].includes(planFor(b, p.id)?.circle)) add("close", p.id, say(p.strength));
  for (const t of told.values()) add("other", t.person, "You added them");
  return [...seen.values()].sort((x, y) => ["helped", "hand", "close", "other"].indexOf(x.group) - ["helped", "hand", "close", "other"].indexOf(y.group) || LEVEL[y.p.strength] - LEVEL[x.p.strength] || x.p.name.localeCompare(y.p.name));
}
// Something that just happened and could be worth telling, if he has not made it news yet.
export const newsworthy = (b, today) => b.all("stage").filter((s) => ["accepted", "selected"].includes(s.stage) && !["event", "campus"].includes(roleOf(b, s.application)?.kind) && live(b.get("application", s.application)) && s.state === "done" && sure(s) && gap(s.day, today) <= 60 && gap(s.day, today) >= 0 && !b.where("milestone", "application", s.application).length).map((s) => ({ application: s.application, day: s.day, name: `${STAGES[s.stage].say}: ${roleName(b, b.get("role", b.get("application", s.application)?.role))}` })).sort((x, y) => y.day.localeCompare(x.day));

// Days ahead that concern someone, and people he can write to again.
export const comingUp = (b, today, days = 60) => [
  ...b.all("moment").filter((m) => !m.spent || m.yearly).map((m) => ({ id: m.id, day: falls(m, today), person: m.person, firm: m.firm, what: m.what, kind: m.kind })),
  ...b.all("keep").filter((k) => k.not_before > today && k.every !== "never").map((k) => ({ id: k.person, day: k.not_before, person: k.person, firm: null, what: k.wait ? `You can write again: ${k.wait}` : "You can write again", kind: "wait" })),
].filter((x) => x.day > today && gap(today, x.day) <= days).sort((x, y) => x.day.localeCompare(y.day));

// How it is going, in counts he can open. A small number is a fact here, not a grade.
export function standing(b, today) {
  const rows = keeping(b, today).filter((x) => x.rhythm.weeks && x.state !== "paused"), on = rows.filter((x) => x.last && gap(x.last, today) <= x.rhythm.weeks * 7), intros = b.all("intro").filter((i) => ["named", "made"].includes(i.state) && i.other), met = intros.filter((i) => seatsOf(b, i.other).some((m) => m.state === "done" && TALK.includes(m.purpose) && m.day >= i.day)), open = new Set(loops(b, today).map((x) => x.id));
  const mine = b.all("promise").filter((x) => x.who === "me"), talks = b.all("meeting").filter((m) => m.state === "done" && TALK.includes(m.purpose)), months = [];
  const start = new Map();
  for (const m of talks) for (const w of b.where("meeting_person", "meeting", m.id)) if (!start.has(w.person) || m.day < start.get(w.person)) start.set(w.person, m.day);
  for (let i = 5; i >= 0; i--) { const d = new Date(`${today.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - i); const key = d.toISOString().slice(0, 7); months.push({ month: key, ids: [...start].filter(([, day]) => day.startsWith(key)).map(([id]) => id) }); }
  const who = (l) => [...new Set(l)];
  return { kept: { of: rows.map((x) => x.id), yes: on.map((x) => x.id) }, intros: { of: who(intros.map((i) => i.other)), met: who(met.map((i) => i.other)), unheard: who(met.filter((i) => open.has(i.id)).map((i) => i.giver)) }, promises: { of: mine.length, kept: mine.filter((x) => x.state === "kept").length, open: mine.filter((x) => x.state === "open").length }, months };
}

// The writing rules he uses, in his order.
export const styles = (b) => b.all("style").filter((s) => !s.off).sort((x, y) => (x.place ?? 999) - (y.place ?? 999) || x.id.localeCompare(y.id));

// Everything needed to write to one person, for a chat with any assistant. It asks for a draft and
// nothing more.
export function letter(b, id, today) {
  const p = b.get("person", id), w = week(b, today), here = [...w.owed, ...w.loop, ...w.moment, ...w.due, ...w.bare, ...w.held].find((x) => x.id === id), ok = pace(b, id, today), last = seatsOf(b, id).filter((m) => m.state === "done" && m.purpose !== "event").at(-1), said = last && gist(b, last, id)?.body, rules = styles(b), words = here?.say ?? material(b, id, today);
  const subjects = [...b.where("attempt", "person", id)].filter((a) => a.subject).sort((x, y) => y.day.localeCompare(x.day)).slice(0, 4).map((a) => `${shortDate(a.day, true)}: ${a.subject}`), advice = b.where("note", "person", id).filter((n) => n.kind === "advice").map((n) => n.body), ties = b.where("tie", "person", id).map((t) => t.name);
  const part = (name, list) => (list.filter(Boolean).length ? [`\n${name}`, ...list.filter(Boolean).map((x) => `- ${x}`)] : []);
  return [
    `Draft one message from me to ${p.name}. Do not send it. I will read it, change it and send it myself.`,
    "Use only the facts below, where \"you\" means me, the sender. If something you need is missing, or two facts disagree, ask me instead of guessing.",
    ...part("Who they are", [[p.title, p.title?.includes(p.team) ? null : p.team, b.get("firm", p.firm)?.name, p.office].filter(Boolean).join(", "), `${say(p.strength)} relationship. We met through: ${say(p.origin).toLowerCase()}.`, [p.connection, ties.length ? ties.join(", ") : null].filter(Boolean).join(". ")]),
    ...part("Why now", here ? here.why.map((x) => x.say) : []),
    ...part("What I could say", words.map((x) => `${x.from}: ${x.text}`)),
    ...part("Our last talk", last ? [`${shortDate(last.day, true)}. ${said ?? "Nothing was written down about it."}`] : []),
    ...part("Advice they gave me", advice), ...part("Worth remembering", [p.remember]),
    ...part("Subjects of my earlier messages, so that this one is different", subjects),
    ...part("Timing", [ok.say]),
    ...(rules.length ? ["\nMy writing rules. They come before anything else you know about my style.", ...rules.map((r, i) => `${i + 1}. ${r.name}: ${r.rule}${r.how ? ` ${r.how}` : ""}`)] : []),
  ].join("\n");
}

// Saving, the same way for the website and the assistants ----------------------------------
const add = (type, set, as) => ({ do: "add", type, set, ...(as && { as }) });
export const edit = (type, r, set) => ({ do: "edit", type, id: r.id, version: r.version, set });
// One plan for each person, and one mark for each person and piece of news.
export const planned = (b, person, set) => { const old = planFor(b, person); return old ? edit("keep", old, set) : add("keep", { person, ...set }); };
export const tell = (b, milestone, person, set) => { const old = b.where("told", "milestone", milestone).find((t) => t.person === person); return old ? edit("told", old, set) : add("told", { milestone, person, ...set }); };
// A planned chat that took place changes the planned one. A second report of the same day adds to it.
export const chatOn = (b, person, day, state = "done") => { const all = seatsOf(b, person).filter((m) => !["interview", "event", "program"].includes(m.purpose)); return (state === "done" && all.find((m) => m.state === "done" && m.day === day)) || all.find((m) => m.state === "scheduled" && Math.abs(gap(m.day, day)) <= 1 && (state !== "scheduled" || m.day === day)) || null; };
export function theChat(b, person, { day, at, state, source: from, place, purpose, thanked, came_from, attempt }) {
  const was = chatOn(b, person, day, state), more = { ...(place && { place }), ...(purpose && { purpose }), ...(thanked !== undefined && { thanked }), ...(at && { at }) };
  if (was) {
    if (came_from && came_from !== was.came_from) Object.assign(more, { came_from, attempt: attempt ?? null });
    const set = Object.fromEntries(Object.entries({ ...more, state, ...(was.day !== day && { day, at: at ?? null }) }).filter(([k, v]) => (was[k] ?? null) !== v));
    return { ref: was.id, old: true, changes: Object.keys(set).length ? [edit("meeting", was, set)] : [] };
  }
  // An introduction or an event he already saved explains the chat. Otherwise it stays unclear.
  const led = source(b, person, day), from1 = came_from ?? led.came_from ?? "unclear";
  return { ref: "@chat", old: false, changes: [add("meeting", { name: b.get("person", person).name, purpose: "networking", came_from: from1, attempt: attempt !== undefined ? attempt : from1 === led.came_from ? led.attempt : null, day, state, source: from, ...more }, "chat"), add("meeting_person", { meeting: "@chat", person })] };
}
// A new job: the old one goes into their history, the old work address is set aside, and the move
// itself becomes a reason to write. A promotion keeps the address. A firm that is not saved yet is
// added by the caller, as "@firm".
export function movedTo(b, p, { firm, title, day, source: from, name, link }) {
  const to = b.get("firm", firm)?.name ?? name, stays = firm === p.firm, mails = stays ? [] : b.where("contact", "person", p.id).filter((c) => c.kind === "email" && c.status !== "old" && !/@(gmail|outlook|hotmail|yahoo|icloud|me|proton)\./i.test(c.value) && !/\.edu$/i.test(c.value));
  return [
    ...(p.firm || p.title ? [add("job", { person: p.id, firm: p.firm, title: p.title, ended: day })] : []),
    edit("person", p, { firm, title: title ?? null, ...(!stays && { team: null }) }), ...mails.map((c) => edit("contact", c, { status: "old" })),
    add("moment", { person: p.id, kind: stays ? "promoted" : "moved", what: (stays ? `${p.name} is now ${title ?? "in a new role"} at ${to}` : `${p.name} moved to ${to}${title ? ` as ${title}` : ""}`).slice(0, 300), day, url: link ?? null, certainty: "reported", source: from }),
  ];
}
