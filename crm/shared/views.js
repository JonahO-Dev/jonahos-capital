// What the records mean today. Pure functions over plain rows, shared by the website
// and the assistants, so both always give the same answer.
import { AHEAD, STAGES, STATUSES, plain, say, squash, sure } from "./model.js";

// A small in-memory index: all(type), get(type, id), where(type, field, value).
// With a time zone, a record that has a time also knows which day that is where he is now.
// A "strict" one holds only part of the records. A rule that asks it for a kind that was never
// loaded gets an error, because an empty list would read as "nothing is saved".
export function book(tables, zone, strict) {
  const ids = {}, fields = {};
  const all = (type) => {
    if (strict && !tables[type]) throw Object.assign(new Error(`${type} was not loaded`), { missing: type });
    return tables[type] ?? [];
  };
  const get = (type, id) => (id ? (ids[type] ??= new Map(all(type).map((r) => [r.id, r]))).get(id) ?? null : null);
  const where = (type, field, value) => {
    const k = type + "." + field;
    if (!fields[k]) {
      fields[k] = new Map();
      for (const r of all(type)) (fields[k].get(r[field]) ?? fields[k].set(r[field], []).get(r[field])).push(r);
    }
    return fields[k].get(value) ?? [];
  };
  const day = (r, d = "day", t = "at") => (r[t] && zone ? localDay(new Date(r[t]), zone) : r[d]);
  // A book never changes, so a list that several pages need is worked out once.
  const kept = new Map(), once = (name, make) => { if (!kept.has(name)) kept.set(name, make()); return kept.get(name); };
  return { all, get, where, day, once, zone };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (d, year) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}${year ? ", " + d.slice(0, 4) : ""}`;
export const gap = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
export const shift = (day, n) => new Date(Date.parse(day + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
// Building a date formatter is slow, so each time zone gets one, and each moment is worked out once.
// The very first formatter and the first sorting of names take longest of all. Both are done here,
// when the program starts, and not while someone waits for an answer.
const clock = (zone) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
const clocks = new Map(["America/New_York", "America/Los_Angeles"].map((z) => [z, clock(z)])), known = new Map();
"a".localeCompare("b");
export const localDay = (when, zone) => {
  const k = zone + +when;
  if (!known.has(k)) {
    if (!clocks.has(zone)) clocks.set(zone, clock(zone));
    if (known.size > 5000) known.clear();
    known.set(k, clocks.get(zone).format(when));
  }
  return known.get(k);
};
// A time the way people write it, such as "11:17 AM ET", on one day. Without a zone it is his own.
const ZONES = { et: "America/New_York", est: "America/New_York", edt: "America/New_York", eastern: "America/New_York", ct: "America/Chicago", cst: "America/Chicago", cdt: "America/Chicago", central: "America/Chicago", mt: "America/Denver", mst: "America/Denver", mdt: "America/Denver", mountain: "America/Denver", pt: "America/Los_Angeles", pst: "America/Los_Angeles", pdt: "America/Los_Angeles", pacific: "America/Los_Angeles", utc: "UTC", gmt: "UTC", london: "Europe/London", bst: "Europe/London", cet: "Europe/Paris", hkt: "Asia/Hong_Kong", sgt: "Asia/Singapore" };
const hands = new Map(), hand = (zone) => hands.get(zone) ?? hands.set(zone, new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })).get(zone);
const wall = (at, zone) => { const p = Object.fromEntries(hand(zone).formatToParts(at).map((x) => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
export function instant(day, words, zone = "America/New_York") {
  const s = String(words ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) return Number.isNaN(Date.parse(s)) ? null : new Date(s).toISOString().slice(0, 19) + "Z";
  const m = /^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?[\s,]*(?:\(?([a-z]+)(?: (?:standard |daylight )?time)?\)?)?$/i.exec(s);
  if (!m || !day || +m[1] > (m[3] ? 12 : 23) || (m[3] && +m[1] < 1) || +(m[2] ?? 0) > 59 || (!m[3] && m[2] === undefined) || (m[4] && !ZONES[m[4].toLowerCase()])) return null;
  const at = m[4] ? ZONES[m[4].toLowerCase()] : zone, hour = m[3] ? (+m[1] % 12) + (/^p/i.test(m[3]) ? 12 : 0) : +m[1], want = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), hour, +(m[2] ?? 0));
  // The clock there is some hours off. Asking twice settles the nights when it changes.
  let guess = want; for (let i = 0; i < 2; i++) guess += want - wall(guess, at);
  return new Date(guess).toISOString().slice(0, 19) + "Z";
}
const faces = new Map(), face = (zone) => faces.get(zone) ?? faces.set(zone, new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit", timeZoneName: "short" })).get(zone);
export const clockWords = (at, zone = "America/New_York") => face(zone).format(new Date(at)).replace(/\u202f/g, " ");
export const when = (day, today) => {
  const n = gap(today, day);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n < 0 ? `${-n} days ago` : `in ${n} days`;
};
const byDay = (a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999") || (a.at ?? "").localeCompare(b.at ?? "");
export const live = (a) => !!a && !["rejected", "closed"].includes(a.status);
// Sent, whether or not the submission itself was written down. An interview proves it.
export const wasSent = (a) => !!a && (!!a.sent_day || ["submitted", "assessment", "interview", "offer", "rejected", "joined"].includes(a.status));
const activeCycles = (b) => b.all("cycle").filter((c) => c.active);
// Several cycles can be open at once. The latest one is what he is recruiting for now.
const yearOf = (c) => c.name.match(/\b20\d\d\b/)?.[0] ?? "";
export const mainCycle = (b) => [...activeCycles(b)].sort((x, y) => yearOf(y).localeCompare(yearOf(x)) || x.id.localeCompare(y.id))[0] ?? null;
const inPlay = (b, role) => !role.cycle || !activeCycles(b).length || !!b.get("cycle", role.cycle)?.active;
const TIE = { strong: 3, warm: 2, responded: 1, contacted: 0, prospect: 0 };

export const roleName = (b, role) => (role ? `${b.get("firm", role.firm)?.name ?? "Unknown firm"}, ${role.name}` : "");
export const peopleAt = (b, firm) => b.where("person", "firm", firm).filter((p) => p.strength !== "prospect").sort((x, y) => TIE[y.strength] - TIE[x.strength] || (y.last_day ?? "").localeCompare(x.last_day ?? ""));
export const applicationFor = (b, role) => b.where("application", "role", role)[0] ?? null;
export const stagesOf = (b, app) => [...b.where("stage", "application", app)].sort((x, y) => byDay(x, y) || (STAGES[x.stage].rank ?? 9) - (STAGES[y.stage].rank ?? 9));

// A receipt that does not say which role it is for is saved as a role "not named". It may turn out
// to be one of the others, so a limit counts it but says so.
const UNNAMED = /\bnot named\b/i;
// How many of the allowed applications are used in one cycle. A limit saved on a parent
// covers every firm that is part of it. A limit saved on one firm covers that firm and
// anything below it. The tightest one decides. A role without a cycle counts as this one.
const under = (b, id, seen = new Set()) => { if (!seen.has(id)) { seen.add(id); for (const f of b.where("firm", "parent", id)) under(b, f.id, seen); } return seen; };
const sentAt = (b, ids, cycle) => [...ids].flatMap((id) => b.where("role", "firm", id)).filter((r) => r.kind === "job" && (!cycle || !r.cycle || r.cycle === cycle) && wasSent(applicationFor(b, r.id)));
// What one firm's own limit covers, and how much of it is used.
export function allowance(b, f, cycle) {
  const firms = [...under(b, f.id)], roles = sentAt(b, firms, cycle);
  return { firms, roles, used: roles.length, left: Math.max(0, f.cap - roles.length), unnamed: roles.filter((r) => UNNAMED.test(r.name)).length };
}
export function slots(b, firm, cycle) {
  cycle ??= mainCycle(b)?.id ?? null;
  let best = null;
  const seen = new Set();
  for (let f = b.get("firm", firm); f && !seen.has(f.id); f = b.get("firm", f.parent)) {
    seen.add(f.id);
    if (!f.cap) continue;
    const { firms, used, left, unnamed } = allowance(b, f, cycle);
    if (!best || left < best.left) best = { used, cap: f.cap, left, by: f.id, name: f.name, shared: firms.length > 1, ...(unnamed && { unnamed }) };
  }
  return best ?? { used: sentAt(b, [firm], cycle).length, cap: null, left: null, by: null, name: b.get("firm", firm)?.name ?? null, shared: false };
}
export const limitLine = (s) => (s?.cap ? `${s.name} allows ${s.cap} per cycle${s.shared ? " across its firms" : ""}, and ${s.used} ${s.used === 1 ? "is" : "are"} ${s.unnamed ? `saved as sent. ${s.unnamed} of those ${s.unnamed === 1 ? "does" : "do"} not say which role, so between ${s.used - s.unnamed} and ${s.used} are used. Check its portal before you count on that` : "used"}.` : "");

// The date to trust when several are saved: the surest one, then the earliest.
const TRUST = ["confirmed", "reported", "estimated", "inferred"];
const bestDate = (list) => [...list].sort((x, y) => TRUST.indexOf(x.certainty) - TRUST.indexOf(y.certainty) || byDay(x, y))[0];

// Eligibility is a gate. After that, every point has a stated reason.
export const WEIGHTS = { urgency: 4, fit: 3, people: 2, value: 2, prep: 1 };
export const opportunities = (b, today) => b.once("opportunities" + today, () => rankRoles(b, today));
function rankRoles(b, today) {
  const out = [];
  for (const role of b.all("role")) {
    const app = applicationFor(b, role.id);
    if (role.kind !== "job" || role.eligible === "no" || !inPlay(b, role) || (app && app.status !== "planned")) continue;
    const dates = b.where("role_date", "role", role.id);
    const pick = (kind) => { const d = bestDate(dates.filter((x) => x.kind === kind)); return d && { day: b.day(d), certainty: d.certainty }; };
    const close = pick("deadline"), open = pick("opens"), aim = pick("target");
    if (close && close.certainty === "confirmed" && close.day < today) continue;
    const reasons = [], passed = close && sure(close) && close.day < today;
    // A deadline that passed weeks ago is no longer something to act on. The Pipeline still shows it.
    if (passed && gap(close.day, today) > 10) continue;
    let urgency = 0;
    if (passed) reasons.push(`The reported deadline was ${when(close.day, today)}. Check whether it is still open`);
    else if (close && sure(close)) {
      const n = gap(today, close.day);
      urgency = n <= 3 ? 3 : n <= 10 ? 2 : n <= 30 ? 1 : 0;
      reasons.push(`Closes ${when(close.day, today)}`);
    } else if (open && open.day > today) {
      const n = gap(today, open.day);
      urgency = n <= 3 ? 2 : n <= 14 ? 1 : 0;
      reasons.push(`${sure(open) ? "Opens" : "Expected to open"} ${when(open.day, today)}`);
    } else if (aim && aim.day >= today) {
      urgency = gap(today, aim.day) <= 3 ? 2 : 1;
      reasons.push(`Your target is ${when(aim.day, today)}`);
    } else if (close) reasons.push("Closing date is an estimate");
    const team = peopleAt(b, role.firm).filter((p) => TIE[p.strength] >= 1 && p.contact !== "stop"), people = team.length ? TIE[team[0].strength] : 0;
    const warm = team.filter((p) => TIE[p.strength] >= 2).length;
    reasons.push(warm ? `${warm} warm ${warm === 1 ? "contact" : "contacts"}` : team.length ? "One person replied" : "No contact yet");
    if (role.fit === 3) reasons.push("Strong fit");
    const s = slots(b, role.firm, role.cycle);
    if (s.cap) reasons.push(s.left ? `${s.left} of ${s.cap} applications left${s.shared && s.by !== role.firm ? ` across ${s.name}` : ""}` : "No applications left");
    if (role.eligible === "unclear") reasons.push("Check eligibility");
    if (s.cap && !s.left) continue;
    const got = { urgency, fit: role.fit ?? 1, people, value: role.value ?? 1, prep: 3 - (role.prep ?? 2) };
    const most = Object.values(WEIGHTS).reduce((x, y) => x + y) * 3;
    const score = Math.round((100 * Object.entries(WEIGHTS).reduce((t, [k, w]) => t + w * got[k], 0)) / most);
    out.push({ id: role.id, firm: b.get("firm", role.firm)?.name, name: role.name, office: role.office, application: app?.id ?? null, score, parts: got, reasons, day: close && sure(close) && !passed ? close.day : open?.day ?? aim?.day ?? null, warm });
  }
  return out.sort((x, y) => y.score - x.score || (x.day ?? "9").localeCompare(y.day ?? "9") || x.id.localeCompare(y.id));
}

// An assessment matters while at least one application it counts for is still alive.
export const needed = (b, a) => { const uses = b.where("assessment_use", "assessment", a.id); return !uses.length || uses.some((u) => live(b.get("application", u.application))); };

// Everything dated, in one list. Only confirmed or reported dates count as deadlines.
// Amber is due, violet is an interview, a dashed outline is a guess or your own target.
export function calendar(b, from, to) {
  const out = [], inside = (d) => d && d >= from && d <= to;
  for (const d of b.all("role_date")) {
    const role = b.get("role", d.role), app = role && applicationFor(b, role.id);
    const day = b.day(d);
    if (!role || !inside(day)) continue;
    if (d.kind === "event") { if (live(app) && stagesOf(b, app.id).length) out.push({ day, at: d.at, zone: d.zone, title: roleName(b, role), what: say(role.kind, "role"), tone: "plain", type: "application", id: app.id }); continue; }
    if (role.eligible === "no" || wasSent(app) || (app && !live(app))) continue;
    const guess = !sure(d);
    // His own target adds nothing on a day that already has a real date for the same role.
    if (d.kind === "target" && b.where("role_date", "role", role.id).some((x) => x.kind !== "target" && sure(x) && b.day(x) === day)) continue;
    out.push({ day, at: d.at, zone: d.zone, title: roleName(b, role), what: d.kind === "target" ? "Your target" : guess ? (d.kind === "opens" ? "Expected opening" : "Estimated close") : d.kind === "opens" ? "Opens" : "Deadline", tone: d.kind === "target" || guess ? "planned" : d.kind === "opens" ? "plain" : "assessment", type: "role", id: role.id });
  }
  for (const s of b.all("stage")) if (s.stage === "interview" && ["scheduled", "done"].includes(s.state) && inside(b.day(s))) {
    const app = b.get("application", s.application), role = b.get("role", app?.role);
    // A rejection or withdrawal takes what was still ahead off the calendar.
    if (!role || (s.state === "scheduled" && !live(app))) continue;
    out.push({ day: b.day(s), at: s.at, title: roleName(b, role), what: say(s.round ?? "interview"), tone: "interview", type: "application", id: s.application, minutes: 45, busy: s.state === "scheduled" });
  }
  for (const a of b.all("assessment")) if (a.state === "open" && inside(b.day(a, "due_day", "due_at")) && needed(b, a)) out.push({ day: b.day(a, "due_day", "due_at"), at: a.due_at, title: a.name, what: "Assessment due", tone: "assessment", type: "assessment", id: a.id });
  for (const m of b.all("meeting")) if (m.state === "scheduled" && inside(b.day(m))) out.push({ day: b.day(m), at: m.at, title: m.name ?? "Chat", what: m.purpose === "networking" ? "Chat" : say(m.purpose), tone: "plain", type: "meeting", id: m.id, minutes: m.minutes ?? 30, busy: true });
  for (const t of b.all("task")) if (t.state === "open" && inside(b.day(t, "due_day", "due_at"))) out.push({ day: b.day(t, "due_day", "due_at"), at: t.due_at, title: t.name, what: t.kind === "deadline" ? "Deadline" : "To do", tone: t.kind === "deadline" ? "assessment" : "plain", type: "task", id: t.id });
  out.sort(byDay);
  // Two timed commitments that overlap are flagged on both.
  const timed = out.filter((x) => x.busy && x.at);
  for (const x of timed) for (const y of timed) if (x !== y) {
    const [s, t] = [Date.parse(x.at), Date.parse(y.at)];
    if (s < t + y.minutes * 6e4 && t < s + x.minutes * 6e4) x.clash = y.title;
  }
  return out;
}

export const promises = (b, today) => b.once("promises" + today, () => owed(b, today));
function owed(b, today) {
  const open = b.all("promise").filter((p) => p.state === "open").map((p) => ({ id: p.id, who: p.who, what: p.what, person: p.person, name: b.get("person", p.person)?.name, day: p.day, follow: p.follow_day, late: !!p.follow_day && p.follow_day <= today }))
    .sort((x, y) => (x.follow ?? "9").localeCompare(y.follow ?? "9"));
  // The latest personal reply is newer than anything sent or said since.
  const owe = [];
  for (const id of [...new Set(b.all("reply").filter((r) => r.kind === "personal").map((r) => r.person))].sort()) {
    const p = b.get("person", id);
    if (!p || p.contact === "stop") continue;
    const last = b.where("reply", "person", p.id).filter((r) => r.kind === "personal").sort(byDay).at(-1), got = last?.day;
    if (!got || last.settled || gap(got, today) > 45) continue;
    const mine = [...b.where("attempt", "person", p.id).map((a) => a.day), ...b.where("meeting_person", "person", p.id).map((s) => b.get("meeting", s.meeting)).filter((m) => m && m.state !== "canceled").map((m) => m.day)].filter(Boolean).sort().pop();
    if (!mine || mine < got) owe.push({ id: p.id, name: p.name, firm: b.get("firm", p.firm)?.name, day: got, reply: last.id });
  }
  return { theirs: open.filter((p) => p.who === "them"), mine: open.filter((p) => p.who === "me"), owe: owe.sort(byDay) };
}
// Whether something to do is about this person: linked to them, or with their full name in it.
const names = (t, p) => t.person === p.id || ` ${plain(t.name)} `.includes(` ${plain(p.name)} `);
// Chats of the last two weeks that nobody has been thanked for. A message he sent that day or later
// counts as the thank-you, and so does a finished task that says so.
export const thanks = (b, today) => b.once("thanks" + today, () => {
  const out = [];
  for (const m of b.all("meeting")) if (m.state === "done" && !m.thanked && m.dated !== "by" && [...TALKS, "interview"].includes(m.purpose)) {
    const day = b.day(m), n = gap(day, today);
    if (n >= 0 && n <= 14) for (const w of b.where("meeting_person", "meeting", m.id)) {
      const p = b.get("person", w.person), jobs = b.all("task").filter((t) => /\bthank/i.test(t.name) && names(t, p));
      if (!p || p.contact === "stop" || b.where("attempt", "person", p.id).some((a) => a.day >= day && a.delivery !== "bounced") || jobs.some((t) => t.state === "done")) continue;
      out.push({ id: m.id, person: p.id, name: p.name, day, purpose: m.purpose, listed: jobs.some((t) => t.state === "open") });
    }
  }
  return out.sort((x, y) => x.day.localeCompare(y.day) || x.name.localeCompare(y.name));
});

// At most three things. Each says why it made the list.
export function todo(b, today) {
  const list = [], push = (rank, title, why, type, id, more) => list.push({ rank, title, why, type, id, ...more });
  const soon = (day) => (day ? gap(today, day) : 99), clock = (at) => (at ? `, ${clockWords(at, b.zone)}` : "");
  for (const q of b.all("question")) if (q.state === "open" && q.kind === "offer") push(100, q.prompt, "Only you can decide this", "question", q.id);
  for (const s of b.all("stage")) if (s.stage === "interview" && s.state === "scheduled" && live(b.get("application", s.application))) {
    const day = b.day(s), n = soon(day);
    if (n >= 0 && n <= 4) push(92 - n * 4, `Prepare for ${roleName(b, b.get("role", b.get("application", s.application).role))}`, `${say(s.round ?? "interview")} ${when(day, today)}${clock(s.at)}`, "application", s.application, { day, at: s.at });
  }
  for (const a of b.all("assessment")) if (a.state === "open" && needed(b, a)) {
    const day = b.day(a, "due_day", "due_at"), n = soon(day);
    if (n <= 6) push(90 - Math.max(0, n) * 4, `Finish ${a.name}`, n < 0 ? "Past due. Check whether it is still open" : `Due ${when(day, today)}${clock(a.due_at)}`, "assessment", a.id, { day, at: a.due_at });
  }
  // Something was due to happen, and nothing here says whether it did.
  for (const u of unsettled(b, today)) if (u.kind === "happened" && u.level !== "low") push(64, u.prompt, "It was planned, but nothing says it happened", u.type, u.id, { day: u.day });
  for (const t of b.all("task")) if (t.state === "open") {
    const due = b.day(t, "due_day", "due_at"), n = soon(due);
    if (n > 3 && t.level !== "high") continue;
    push(({ high: 78, normal: 62, low: 44 })[t.level] - Math.min(12, Math.max(-3, n)) * 3 + (t.kind === "deadline" ? 10 : 0), t.name, due ? `${n < 0 ? "Was due" : "Due"} ${when(due, today)}${clock(t.due_at)}` : "High priority, no date", "task", t.id, { day: due, done: true });
  }
  for (const o of opportunities(b, today).slice(0, 5)) if (o.parts.urgency >= 2) push(60 + o.score / 5, `Apply to ${o.firm}, ${o.name}`, o.reasons.slice(0, 2).join(". "), "role", o.id, { day: o.day });
  const p = promises(b, today);
  for (const x of p.owe.slice(0, 2)) push(70 - Math.min(10, gap(x.day, today)), `Reply to ${x.name}`, `They wrote ${when(x.day, today)}. Tick it off if you answered or need not`, "reply", x.reply, { done: true, open: x.id });
  for (const x of p.mine) if (x.late) push(66, x.what, `You promised ${x.name ?? "this"} by ${when(x.follow, today)}`, "promise", x.id, { done: true });
  // A thank-you is best within a day. One that he already wrote down as a task is not listed twice.
  for (const x of thanks(b, today)) if (!x.listed) push(gap(x.day, today) <= 2 ? 68 : 52, `Thank ${x.name}`, `You ${x.purpose === "interview" ? "had an interview" : "talked"} ${when(x.day, today)}`, "meeting", x.id, { done: true, open: x.person });
  return list.sort((x, y) => y.rank - x.rank || x.title.localeCompare(y.title));
}

// The plausible range around a rate. Small samples give wide ranges, on purpose.
export function range(k, n) {
  if (!n) return null;
  const z = 1.96, p = k / n, c = (p + (z * z) / 2 / n) / (1 + (z * z) / n), h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / 4 / n / n)) / (1 + (z * z) / n);
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
export const ENOUGH = 20;

// Outreach credit ------------------------------------------------------------
// One approach is a first or fresh message and the follow-ups that continue it. It has one
// channel, one origin and one recruiting cycle. A follow-up that differs in any of these
// starts an approach of its own, however it is linked. So an email from last year, or a cold
// one, never collects what a later introduction or an existing relationship earned.
const bouncedMail = (b, a) => a.delivery === "bounced" || b.where("reply", "attempt", a.id).some((r) => r.kind === "bounce");
const WARMTH = ["unclear", "cold", "named", "event", "introduction", "existing"];
const warmer = (x, y) => WARMTH[Math.max(WARMTH.indexOf(x), WARMTH.indexOf(y))];
// Without a saved cycle, only messages sent within this many days belong together.
const NEAR = 120;
export const sequences = (b, person) => (person ? threads(b, person) : b.once("sequences", () => threads(b)));
function threads(b, person) {
  const out = [], owner = new Map(), order = { first: 0, fresh: 1, follow_up: 2 };
  const people = person ? [person] : [...new Set(b.all("attempt").map((a) => a.person))];
  for (const id of people) {
    const mine = [];
    for (const a of [...b.where("attempt", "person", id)].sort((x, y) => byDay(x, y) || order[x.step] - order[y.step] || x.id.localeCompare(y.id))) {
      const near = (q) => q.channel === a.channel && (a.cycle && q.cycle ? a.cycle === q.cycle : gap(q.messages.at(-1).day, a.day) <= NEAR);
      const linked = a.step === "follow_up" && a.follows ? owner.get(a.follows) : null;
      const could = linked ? [linked] : a.step === "follow_up" ? mine.filter(near) : [];
      // Following an introduction keeps its origin, whatever the new message is marked as.
      const route = could.reduce((r, q) => warmer(r, q.route), a.route);
      let s = could.length === 1 && near(could[0]) && could[0].route === route ? could[0] : null;
      // A follow-up that could continue two conversations with different origins proves neither.
      if (!s) mine.push(s = { id: a.id, person: id, cycle: a.cycle, route, channel: a.channel, day: a.day, messages: [], loose: new Set(could.map((q) => q.route)).size > 1 });
      s.cycle ??= a.cycle;
      s.messages.push(a);
      owner.set(a.id, s);
    }
    out.push(...mine);
  }
  return { list: out, of: (attempt) => owner.get(attempt) ?? null };
}
const CREDITED = ["cold", "named"];
const TALKS = ["networking", "mentoring", "peer"];
const byEmail = (s) => !!s && s.channel === "email" && CREDITED.includes(s.route);
// Every sign that the two of them already knew each other, with the approach behind it.
function contacts(b, person, { list, of }) {
  return [
    ...b.where("reply", "person", person).filter((r) => r.kind === "personal").map((r) => ({ day: r.day, by: of(r.attempt) })),
    ...b.where("meeting_person", "person", person).map((w) => b.get("meeting", w.meeting)).filter((m) => m && m.state === "done" && TALKS.includes(m.purpose)).map((m) => ({ day: m.day, by: m.came_from === "email" ? of(m.attempt) : null })),
    ...b.where("intro", "other", person).filter((i) => i.state === "made").map((i) => ({ day: i.made_day ?? i.day, by: null })),
    ...list.filter((s) => s.person === person && ["event", "introduction", "existing"].includes(s.route)).map((s) => ({ day: s.day, by: null })),
  ];
}

// People he emailed cold or through a named connection, who answered, and who he met
// because of that email. A person counts once in each recruiting cycle. Introductions,
// events, LinkedIn, existing relationships and interviews are left out. So is an email marked
// cold to someone he already knew by then, which is listed instead. A bounced email stays in
// the total. A reply or chat with no clear origin is listed too, never credited.
export function outreach(b, { from, to, cycle, group } = {}) {
  const all = sequences(b), { list, of } = all, rows = new Map(), unclear = new Set(), known = new Set(), met = new Map(), again = new Set();
  let unfiled = 0;
  for (const s of list) {
    if (!byEmail(s) || !b.get("person", s.person) || (from && s.day < from) || (to && s.day > to)) continue;
    if (cycle && !s.cycle) unfiled++;
    if (cycle && s.cycle !== cycle) continue;
    if (!met.has(s.person)) met.set(s.person, contacts(b, s.person, all));
    // What this cycle's own emails started does not make a later one of them warm.
    if (met.get(s.person).some((c) => c.day < s.day && !(byEmail(c.by) && c.by.cycle === s.cycle))) { known.add(s.person); continue; }
    // An earlier season's email that nobody answered. The new one is a fresh start, not a first contact.
    if (list.some((x) => x.person === s.person && byEmail(x) && x.day < s.day && x.cycle !== s.cycle)) again.add(s.person);
    const got = b.where("reply", "person", s.person).filter((r) => of(r.attempt) === s);
    const talked = b.where("meeting_person", "person", s.person).some((w) => {
      const m = b.get("meeting", w.meeting);
      return m && m.state === "done" && m.purpose === "networking" && m.came_from === "email" && of(m.attempt) === s;
    });
    const key = s.person + "|" + (s.cycle ?? ""), one = { route: s.route, replied: got.some((r) => r.kind === "personal"), automatic: got.some((r) => r.kind === "automatic"), bounced: s.messages.every((a) => bouncedMail(b, a)), met: talked, group: group ? group(b.get("person", s.person), s) ?? "Unknown" : null };
    if (!rows.has(key)) rows.set(key, { person: s.person, cycle: s.cycle, day: s.day, parts: [] });
    const row = rows.get(key);
    row.parts.push(one);
    if (s.day < row.day) row.day = s.day;
  }
  const sum = (row, parts) => ({ person: row.person, cycle: row.cycle, day: row.day, route: parts[0].route, replied: parts.some((x) => x.replied), automatic: parts.some((x) => x.automatic), met: parts.some((x) => x.met), bounced: parts.every((x) => x.bounced), group: parts[0].group });
  const people = [...rows.values()].map((row) => sum(row, row.parts)), groups = {};
  if (group) for (const row of rows.values()) for (const name of new Set(row.parts.map((x) => x.group))) (groups[name] ??= []).push(sum(row, row.parts.filter((x) => x.group === name)));
  const lost = (attempt) => !of(attempt) || of(attempt).loose;
  for (const { person, day } of rows.values()) {
    if (b.where("reply", "person", person).some((r) => r.kind === "personal" && lost(r.attempt) && r.day >= day)) unclear.add(person);
    if (b.where("meeting_person", "person", person).some((w) => { const m = b.get("meeting", w.meeting); return m && m.state === "done" && m.purpose === "networking" && m.day >= day && (m.came_from === "unclear" || (m.came_from === "email" && lost(m.attempt))); })) unclear.add(person);
  }
  const ids = (l) => [...new Set(l.map((r) => r.person))];
  const count = (l) => ({ n: l.length, replied: l.filter((r) => r.replied).length, met: l.filter((r) => r.met).length, bounced: l.filter((r) => r.bounced).length, automatic: l.filter((r) => r.automatic).length, people: ids(l), who: { replied: ids(l.filter((r) => r.replied)), met: ids(l.filter((r) => r.met)) } });
  return { ...count(people), rows: people, unclear: [...unclear], known: [...known], again: [...again], unfiled, groups: Object.entries(groups).map(([name, l]) => ({ name, ...count(l) })).sort((x, y) => y.n - x.n || x.name.localeCompare(y.name)) };
}

// Where a chat that grew out of a message came from: its origin if it had one of its own,
// and otherwise the way it was sent.
export const cameFrom = (a) => (["introduction", "event", "existing"].includes(a.route) ? a.route : ["email", "linkedin", "in_person"].includes(a.channel) ? a.channel : "other");
// What most likely led to a chat, offered as a starting point he can change. When the
// records point to more than one thing, or to nothing, it says so and picks nothing.
export function source(b, person, day) {
  const { list, of } = sequences(b, person), p = b.get("person", person);
  const talks = b.where("meeting_person", "person", person).map((w) => b.get("meeting", w.meeting)).filter((m) => m && m.state === "done" && TALKS.includes(m.purpose) && m.day < day).map((m) => m.day).sort();
  const since = talks.at(-1) ?? "", replies = b.where("reply", "person", person).filter((r) => r.kind === "personal" && r.day <= day && r.day >= since && of(r.attempt)).sort(byDay);
  const answered = [...new Set(replies.map((r) => of(r.attempt)))].filter((s) => !since || s.day > since), from = answered.length === 1 && !answered[0].loose ? cameFrom(answered[0]) : null;
  if (from && from !== "other") return { came_from: from, attempt: replies.filter((r) => of(r.attempt) === answered[0]).at(-1).attempt };
  if (answered.length) return { came_from: null, attempt: null };
  if (since) return { came_from: "existing", attempt: null };
  if (list.some((s) => ["email", "linkedin"].includes(s.channel))) return { came_from: null, attempt: null };
  return { came_from: { introduction: "introduction", linkedin: "linkedin", in_person: "in_person", event: "event", mentor: "existing", existing: "existing", peer: "existing" }[p?.origin] ?? null, attempt: null };
}
// The message a reply answers, when only one conversation was open by then.
export function answers(b, person, day) {
  const open = sequences(b, person).list.map((s) => s.messages.filter((a) => a.day <= day)).filter((l) => l.length);
  return open.length === 1 ? open[0].at(-1).id : null;
}
// The kind of message that comes next, what it follows and where it comes from. Someone he has
// already heard from or been introduced to is not written to cold.
export function nextMessage(b, person, today) {
  const cycle = mainCycle(b)?.id ?? null, all = sequences(b, person), last = all.list.filter((s) => s.channel === "email" && (!s.cycle || !cycle || s.cycle === cycle)).at(-1);
  const route = contacts(b, person, all).some((c) => c.day <= today) ? "existing" : undefined;
  if (!all.list.length) return { step: "first", follows: null, cycle, route };
  const waiting = last && gap(last.messages.at(-1).day, today) <= 45 && !b.where("reply", "person", person).some((r) => r.kind === "personal" && r.day >= last.day) && !last.messages.every((a) => bouncedMail(b, a));
  return waiting ? { step: "follow_up", follows: last.messages.at(-1).id, cycle: last.cycle ?? cycle, route: last.route } : { step: "fresh", follows: null, cycle, route };
}

// Applications ---------------------------------------------------------------
// Two different things, never mixed: the rounds that are recorded as completed, and the
// furthest point each application is known to have reached. A final round does not prove
// a first one took place, so nothing earlier is filled in.
export const POINTS = ["submitted", "interview", "first", "second", "final", "offer"];
const POINT_NAMES = { submitted: "Submitted", interview: "Interview, round not named", first: "First round", second: "Second round", final: "Final round", offer: "Offer" };
export function progress(b, cycle) {
  const apps = b.all("application").filter((a) => {
    const role = b.get("role", a.role);
    return role && role.kind === "job" && (!cycle || role.cycle === cycle) && (wasSent(a) || stagesOf(b, a.id).some((s) => sure(s) && ["withdrawn", "expired"].includes(s.stage) && a.sent_day));
  }).map((a) => {
    const steps = stagesOf(b, a.id).filter((s) => sure(s) && s.state !== "canceled"), talks = steps.filter((s) => s.stage === "interview"), point = (s) => (["first", "second", "final"].includes(s.round) ? s.round : "interview");
    const done = new Set(talks.filter((s) => s.state === "done").map(point)), ended = !live(a), ahead = new Set(ended ? [] : talks.filter((s) => s.state !== "done").map(point).filter((x) => !done.has(x)));
    const offer = steps.some((s) => ["offer", "accepted", "declined"].includes(s.stage));
    if (offer) done.add("offer");
    done.add("submitted");
    const top = [...done, ...ahead].reduce((t, x) => Math.max(t, POINTS.indexOf(x)), 0), end = steps.filter((s) => STAGES[s.stage].end).at(-1)?.stage ?? null;
    const named = ["first", "second", "final"].filter((r) => done.has(r) || ahead.has(r)).map((r) => POINTS.indexOf(r));
    return { id: a.id, done, ahead, top, offer, over: ended || offer, left: end === "withdrawn" && !offer,
      skipped: named.length > 0 && ["first", "second", "final"].some((r) => POINTS.indexOf(r) < Math.max(...named) && !done.has(r) && !ahead.has(r)),
      undated: !a.sent_day, assessed: steps.filter((s) => s.stage === "assessment"), cases: steps.filter((s) => s.stage === "case") };
  });
  const ids = (l) => l.map((a) => a.id);
  const steps = POINTS.map((code, i) => {
    const here = apps.filter((a) => a.done.has(code)), next = here.filter((a) => a.top > i), left = here.filter((a) => a.top <= i && a.left), settled = here.filter((a) => a.top > i || (a.over && !a.left));
    const ahead = apps.filter((a) => a.ahead.has(code)), furthest = apps.filter((a) => a.top === i);
    return { code, name: POINT_NAMES[code], count: here.length, ahead: ahead.length, next: next.length, settled: settled.length, withdrew: left.length, waiting: here.length - settled.length - left.length, furthest: furthest.length, ids: ids(here), ahead_ids: ids(ahead), furthest_ids: ids(furthest) };
  }).filter((s) => s.code !== "interview" || s.count || s.ahead || s.furthest);
  const did = (key) => ({ done: apps.filter((a) => a[key].some((s) => s.state === "done")).length, due: apps.filter((a) => !a.over && a[key].some((s) => s.state !== "done")).length, ids: ids(apps.filter((a) => a[key].length)) });
  return { total: apps.length, steps, assessments: did("assessed"), cases: did("cases"), skipped: ids(apps.filter((a) => a.skipped)), undated: ids(apps.filter((a) => a.undated)) };
}
// The steps alone. "count" is what was completed. "furthest" is the last point reached.
export const funnel = (b, cycle) => progress(b, cycle).steps;

// Finding the right firm, person and application -----------------------------
// Words that never tell two firms apart, and words that sometimes do.
const LEGAL = new Set("the and of co company llc llp inc lp corp corporation plc ltd group".split(" "));
const COMMON = new Set("partners capital bank advisors advisory securities credit management holdings asset investment investments financial global".split(" "));
// First words that many unrelated firms share.
const PLAIN = new Set("first american america national united royal general new great north south east west pacific atlantic central city state university college federal union".split(" "));
const words = (s) => plain(s).split(" ").filter(Boolean);
const trim = (s) => words(s).filter((w) => !LEGAL.has(w));
const starts = (x, w) => x === w || (w.length > 3 && x.startsWith(w));
// A firm's own name and its other names, each taken apart once. Firms are renamed so rarely that
// this is kept from one question to the next, which is most of the work of finding one.
const apart = new Map();
export function namesOf(f) {
  const k = `${f.name}\n${f.aliases ?? ""}`;
  if (!apart.has(k)) {
    if (apart.size > 5000) apart.clear();
    apart.set(k, [f.name, ...(f.aliases ?? "").split(",")].map((name) => { const all = words(name), short = all.filter((w) => !LEGAL.has(w)); return { all, short, run: all.join(""), key: short.join(""), own: short.filter((w) => !COMMON.has(w)).length }; }).filter((n) => n.all.length));
  }
  return apart.get(k);
}
// "sure" when the name is the firm's own, or a clear short form of it. "maybe" when only
// a common word differs, such as First Capital and First Republic Capital.
export function matchFirms(firms, ask) {
  const all = words(ask), kept = all.filter((w) => !LEGAL.has(w)), want = kept.length ? kept : all, run = all.join(""), key = want.join("");
  if (!want.length) return [];
  const fits = (test) => firms.filter((f) => namesOf(f).some(test)), core = want.filter((w) => !COMMON.has(w));
  const same = fits((n) => n.run === run || (n.key && n.key === key));
  if (same.length) return same.map((firm) => ({ firm, how: "sure" }));
  const short = core.length ? fits((n) => want.every((w) => n.all.some((x) => starts(x, w)))) : [];
  if (short.length) return short.map((firm) => ({ firm, how: "sure" }));
  const close = core.length ? fits((n) => n.own === core.length && core.every((w) => n.all.some((x) => starts(x, w)))) : [];
  if (close.length) return close.map((firm) => ({ firm, how: want.every((w) => core.includes(w) || namesOf(firm).some((n) => n.all.includes(w))) ? "sure" : "maybe" }));
  // A longer name that starts with a saved one, such as HSBC Bank USA, is worth asking about.
  return fits(({ short: x }) => x.length && x.length < want.length && x.every((w, i) => want[i] === w) && (x.length > 1 ? x.some((w) => !COMMON.has(w)) : x[0].length > 2 && !COMMON.has(x[0]) && !PLAIN.has(x[0]))).map((firm) => ({ firm, how: "maybe" }));
}
export const findFirms = (firms, ask) => matchFirms(firms, ask).filter((x) => x.how === "sure").map((x) => x.firm);
export function findPeople(people, ask) {
  const want = words(ask);
  if (!want.length) return [];
  const exact = people.filter((p) => plain(p.name) === want.join(" "));
  return exact.length ? exact : people.filter((p) => want.every((w) => words(p.name).some((x) => x === w || (w.length > 2 && x.startsWith(w)))));
}

// Every fact given is compared on its own: "same", "different", "partly" or "unknown".
// A fact nobody gave, such as an office left out of an email, is not compared at all.
const PLACES = { "d c": "washington", "n y": "new york", nyc: "new york", ny: "new york", "new york city": "new york", manhattan: "new york", sf: "san francisco", "bay area": "san francisco", la: "los angeles", dc: "washington", "washington dc": "washington", philly: "philadelphia" };
const STATES = new Set("al ak az ar ca co ct de fl ga hi id il in ia ks ky me md ma mi mn ms mo mt ne nv nh nj nm nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy us usa uk".split(" "));
// "Multiple" or "TBD" is a gap, not a place. A gap is never evidence against a match.
const NOWHERE = /^(multiple|various|several|many|any|all|other|flexible|tbd|tba|tbc|unknown|unsure|unclear|none|null|n a|na|not (stated|specified|listed|saved|known|given)|nationwide|national|global|us wide|to be (determined|confirmed|announced))( (us )?(offices?|locations?|cities|city|sites?))?$/;
const given = (s) => String(s ?? "").replace(/\bn\/a\b/gi, " ");
const places = (s) => [...new Set(given(s).split(/[,;/|]|\band\b|\bor\b/i).map(plain).map((x) => x.replace(/^greater /, "")).filter((x) => x && !NOWHERE.test(x)).map((x) => PLACES[x] ?? x.replace(/ (office|city|metro|area|[a-z]{2})$/, (m, w) => (w.length > 2 || STATES.has(w) ? "" : m))).map((x) => PLACES[x] ?? x).filter((x) => x && !STATES.has(x)))];
const TERMS = [[/\bu s\b/g, "us"], [/\b(m and a|m a|mergers and acquisitions)\b/g, "merger"], [/\b(lev ?fin)\b/g, "leveraged finance"], [/\becm\b/g, "equity capital markets"], [/\bdcm\b/g, "debt capital markets"], [/\b(rx|restructuring advisory)\b/g, "restructuring"], [/\b(ibd?|investment bank)\b/g, "investment banking"], [/\bpe\b/g, "private equity"], [/\btmt\b/g, "technology media telecom"], [/\bfig\b/g, "financial institution"], [/\b(s and t)\b/g, "sales trading"], [/\busdl\b/g, "direct lending"]];
const VAGUE = new Set("summer winter spring fall off cycle full time analyst associate intern internship program programme role position job opportunity class year team group division department office the and of in for a an to at with multiple various several tbd tba tbc unknown unspecified undecided n/a us usa".split(" "));
const topic = (s) => new Set(words(TERMS.reduce((t, [re, to]) => t.replace(re, to), plain(s))).filter((w) => !VAGUE.has(w) && !VAGUE.has(w.replace(/s$/, "")) && !/^(19|20)\d\d$/.test(w)).map((w) => (w.length > 4 ? w.replace(/s$/, "") : w)));
const compare = (ask, have) => {
  if (!ask.size) return null;
  if (!have.size) return "unknown";
  const missing = [...ask].filter((w) => !have.has(w)), extra = [...have].filter((w) => !ask.has(w));
  return !missing.length ? "same" : missing.length === ask.size || extra.length ? "different" : "partly";
};
// A requisition is a code, not a number. R123 and JR123 are two different jobs, so its letters
// are kept. Only words that announce one, such as "Req" or "Job ID", are dropped. A bare number,
// or the same digits with other zeros in front, is close enough to ask about, never to act on.
const code = (s) => squash(s).replace(/^(?:requisition|req|job|posting|id|number|num|no)+(?=[a-z]*\d)/, "");
const codes = (s) => given(s).split(/[,;/]|\band\b/i).filter((x) => !NOWHERE.test(plain(x))).map(code).filter(Boolean);
const digits = (x) => (x.match(/\d+/g) ?? [""]).sort((m, n) => n.length - m.length)[0], letters = (x) => x.replace(digits(x), "");
// Whether two requisitions share a number.
export const sameCode = (x, y) => codes(x).some((c) => codes(y).includes(c));
const nearly = (x, y) => {
  const [m, n] = [digits(x).replace(/^0+/, ""), digits(y).replace(/^0+/, "")];
  if (m.length >= 3 && m === n) return !letters(x) || !letters(y) || letters(x) === letters(y);
  return (m.length >= 5 && !letters(x) && y.endsWith(m)) || (n.length >= 5 && !letters(y) && x.endsWith(n));
};
const years = (...s) => new Set(s.join(" ").match(/\b20\d\d\b/g) ?? []);
// What a title says about itself. "Program" alone is weak evidence, because plenty of jobs are
// called one, such as a Summer Analyst Program. "Summit" or "coffee chat" is strong evidence.
const JOB = /\b(analyst|associate|intern|internship)s?\b/g, MEET = /\b(event|info session|information session|coffee chat|career fair|panel|webinar|reception|open house)s?\b/g, CLUB = /\b(summit|conference|insight|forum|symposium|competition|scholarship|bootcamp|boot camp)s?\b/g, LOOSE = /\b(program|programme|fellowship|academy)s?\b/g;
const signs = (s, re) => new Set([...plain(s).matchAll(re)].map((m) => m[1])), beyond = (x, y) => [...x].some((w) => !y.has(w));
const kinds = (s) => {
  const w = ` ${plain(s)} `, job = signs(s, JOB), strong = new Set([...signs(s, MEET), ...signs(s, CLUB)]), loose = signs(s, LOOSE);
  return { job, strong, loose, level: ["analyst", "associate"].filter((x) => job.has(x)), season: /\bfull time\b/.test(w) ? "full_time" : /\boff cycle\b/.test(w) ? "off_cycle" : /\bsummer\b/.test(w) ? "summer" : null, kind: strong.size ? (job.size ? null : "program") : job.size ? "job" : loose.size ? "program" : null };
};
// The kind to save for a role nobody has saved yet.
export const roleKind = (s) => (signs(s, MEET).size ? "event" : signs(s, CLUB).size || (signs(s, LOOSE).size && !signs(s, JOB).size) ? "program" : "job");
// A program is not the job, even at the same firm with a similar title. Only a word that the saved
// title does not use itself counts as evidence. "Program" alone is a reason to ask, not to rule out.
function kindOf(role, asked, has, twin) {
  if (role.kind === "job") return asked.job.size ? null : beyond(asked.strong, has.strong) ? "different" : beyond(asked.loose, has.loose) ? "unknown" : null;
  if (!asked.job.size) return asked.strong.size || asked.loose.size ? null : "unknown";
  return twin || !beyond(asked.job, has.job) || asked.strong.size ? "unknown" : "different";
}
// "Evercore Summer Analyst" at Evercore is a Summer Analyst. The firm's own name says nothing about
// the role, unless its short form could be a group, such as Credit or Markets.
const GROUPS = new Set("restructuring credit lending debt equity leveraged merger valuation strategic strategy research trading trade sale sales quant quantitative risk treasury finance financial accounting technology healthcare energy industrial consumer real estate infrastructure wealth asset investment private public growth venture macro market markets banking".split(" "));
function withoutFirm(s, firm) {
  if (!firm) return s;
  const w = words(s), forms = namesOf(firm).flatMap((n) => { const core = n.short.filter((x) => !COMMON.has(x)); return [n.all, n.short, core.some((x) => !GROUPS.has(x)) ? core : []]; }).filter((l) => l.length).sort((x, y) => y.length - x.length);
  for (const l of forms) for (let i = 0; i + l.length <= w.length; i++) if (l.every((x, n) => w[i + n] === x)) return [...w.slice(0, i), ...w.slice(i + l.length)].join(" ");
  return s;
}

function compareRole(b, role, ask) {
  const f = {}, cycle = b.get("cycle", role.cycle), full = topic(`${role.name} ${role.division ?? ""} ${role.team ?? ""}`), unit = topic(`${role.division ?? ""} ${role.team ?? ""}`);
  if (codes(ask.requisition).length) {
    const want = codes(ask.requisition), have = codes(role.requisition);
    f.requisition = !have.length ? "unknown" : want.some((x) => have.includes(x)) ? "same" : want.some((x) => have.some((y) => nearly(x, y))) ? "partly" : "different";
  }
  if (places(ask.office).length) {
    const want = places(ask.office), have = places(role.office);
    f.office = !have.length ? "unknown" : !want.some((x) => have.includes(x)) ? "different" : want.length > 1 && want.some((x) => !have.includes(x)) ? "partly" : "same";
  }
  const firm = b.get("firm", role.firm), bare = (x) => words(withoutFirm(x, firm)).filter((w) => !/^(20\d\d|at|the|an?|of|for|in|on|to|with|and)$/.test(w)).sort().join(" ");
  // A role asked about by its own name is that role, whatever words the name is made of.
  const own = !!ask.role && bare(ask.role) === bare(role.name), first = compare(topic(ask.role), full), named = first && first !== "same" ? withoutFirm(ask.role, firm) : ask.role, title = named === ask.role ? first : compare(topic(named), full);
  if (own || title) f.role = own ? "same" : title;
  for (const k of ["team", "division"]) {
    const want = topic(ask[k]);
    if (!want.size) continue;
    const whole = compare(want, full);
    f[k] = whole === "same" ? "same" : unit.size ? compare(want, unit) : "unknown";
  }
  const asked = kinds(`${own ? "" : ask.role ?? ""} ${ask.cycle ?? ""}`), has = kinds(role.name);
  if (["summer", "full_time", "off_cycle"].includes(cycle?.kind)) has.season ??= cycle.kind;
  if (asked.level.length && has.level.length && !asked.level.some((x) => has.level.includes(x))) f.level = "different";
  if (asked.season && has.season && asked.season !== has.season) f.cycle = "different";
  const kind = ask.role && !own ? kindOf(role, asked, has, title === "same" && compare(topic(role.name), topic(named)) === "same") : null;
  if (kind) f.kind = kind;
  const want = years(ask.cycle ?? "", ask.role ?? ""), have = years(cycle?.name ?? "", role.name);
  if (want.size && f.cycle !== "different") f.cycle = !have.size ? "unknown" : [...want].some((y) => have.has(y)) ? "same" : "different";
  return f;
}
const a = (kind) => `${kind === "event" ? "an" : "a"} ${say(kind).toLowerCase()}`;
const FACTS = { requisition: "requisition", office: "office", role: "role", team: "group", division: "division", level: "level", cycle: "cycle", kind: "kind" };
const shown = (b, role, k) => ({ requisition: role.requisition, office: role.office, role: role.name, team: [role.team, role.division].filter(Boolean).join(", "), division: [role.division, role.team].filter(Boolean).join(", "), level: kinds(role.name).level.join(" or "), cycle: b.get("cycle", role.cycle)?.name, kind: a(role.kind) })[k];

// Every saved role at the firm, sorted into:
//   exact      every fact given agrees, and at least one of them names the role
//   possible   nothing contradicts it, but something given is missing or only partly fits
//   firm       only the firm was given, so there is nothing to tell its roles apart
//   different  something given contradicts it, however few applications the firm has
export function matchRoles(b, ask) {
  const found = ask.firm ? matchFirms(b.all("firm"), ask.firm) : [], direct = new Map(found.map((x) => [x.firm.id, x.how])), family = new Set();
  for (const id of direct.keys()) { const f = b.get("firm", id); if (f.parent) family.add(f.parent); for (const x of b.where("firm", "parent", id)) family.add(x.id); }
  const wanted = codes(ask.requisition), out = [];
  for (const role of b.all("role")) {
    const numbered = wanted.length > 0 && codes(role.requisition).some((x) => wanted.includes(x)), how = direct.get(role.firm) ?? (family.has(role.firm) ? "related" : numbered && !ask.firm ? "sure" : null);
    if (!how && !numbered) continue;
    const facts = compareRole(b, role, ask), list = (v) => Object.keys(facts).filter((k) => facts[k] === v), off = list("different"), why = [];
    for (const k of off) why.push(`${FACTS[k]} is ${shown(b, role, k) ?? "not the same"}${ask[k] ? `, not ${ask[k]}` : ""}`);
    for (const k of list("partly")) why.push(`${FACTS[k]} only partly fits: ${shown(b, role, k)}`);
    for (const k of list("unknown")) why.push(k === "kind" ? `it is ${shown(b, role, k)}` : `no ${FACTS[k]} is saved`);
    if (how !== "sure") why.push(how === "maybe" ? `the firm is saved as ${b.get("firm", role.firm)?.name}` : how === "related" ? `it is at ${b.get("firm", role.firm)?.name}, a related firm` : `it is saved under ${b.get("firm", role.firm)?.name}`);
    const names = ["requisition", "role", "team", "division"].some((k) => facts[k] === "same"), open = list("partly").length + list("unknown").length;
    // A matching requisition number with another fact against it is a contradiction to settle, not a match.
    // "firm" means everything asked agrees, but nothing asked says which role it is.
    let match = off.length ? (facts.requisition === "same" ? "possible" : "different") : how !== "sure" ? (numbered || (names && !open) ? "possible" : "different") : facts.requisition === "same" ? "exact" : open ? "possible" : names ? "exact" : "firm";
    const app = applicationFor(b, role.id);
    out.push({ role: role.id, application: app?.id ?? null, firm: b.get("firm", role.firm)?.name ?? null, name: role.name, kind: role.kind, office: role.office, team: role.team, requisition: role.requisition, cycle: b.get("cycle", role.cycle)?.name ?? null, active: inPlay(b, role), sent: wasSent(app), status: wasSent(app) || app?.sent_day ? STATUSES[app.status] : "Not submitted", submitted: app?.sent_day ?? null, match, numbered: facts.requisition === "same", facts, why });
  }
  const rank = { exact: 0, firm: 1, possible: 2, different: 3 };
  return { firms: found, list: out.sort((x, y) => rank[x.match] - rank[y.match] || y.active - x.active || (y.submitted ?? "").localeCompare(x.submitted ?? "") || x.role.localeCompare(y.role)) };
}

// Have I already applied? "unclear" is an answer too.
export function applied(b, ask) {
  const { firms, list } = matchRoles(b, ask), firm = firms.find((x) => x.how === "sure")?.firm ?? b.get("firm", b.get("role", list.find((r) => r.match !== "different")?.role)?.firm) ?? null;
  if (!firms.length && !list.length) return { answer: "unknown_firm", say: `${ask.firm || "That firm"} is not in the CRM yet, so there is no record of an application.`, records: [], limit: null };
  const asked = [ask.role, ask.team ?? ask.division, ask.office, ask.requisition && `requisition ${ask.requisition}`, ask.cycle].filter(Boolean).join(", ") || ask.firm;
  const pick = (m) => list.filter((r) => m.includes(r.match)), hits = pick(["exact", "firm"]), sent = hits.filter((r) => r.sent), maybe = pick(["possible"]).filter((r) => r.sent), others = pick(["different"]).filter((r) => r.sent);
  const at = { Assessment: "at the assessment stage", Interview: "at the interview stage", Offer: "with an offer" }, took = (r) => r.status === "Offer" && b.where("stage", "application", r.application).some((s) => s.stage === "accepted");
  const line = (r) => `${r.firm}, ${r.name}${r.kind === "job" ? "" : ` (${a(r.kind)})`}${r.office ? ` (${r.office})` : ""}${r.requisition ? `, requisition ${r.requisition}` : ""}${r.active ? "" : `, ${r.cycle}`}, ${r.submitted ? `submitted ${r.submitted}` : "submission date not saved"}, now ${took(r) ? "with the offer accepted" : at[r.status] ?? r.status.toLowerCase()}`;
  const but = (r) => line(r) + (r.why.length ? ` (${r.why.join("; ")})` : "");
  const text = sent.length === 1 ? `Yes. ${line(sent[0])}.` : sent.length ? `Yes, ${sent.length} times: ${sent.map(line).join("; ")}.`
    : maybe.length ? `Not certain. This could be it: ${maybe.map(but).join("; ")}. Check before treating it as the same role.`
    : `No application to ${asked} is recorded.${hits.length ? ` ${hits.length === 1 ? "That role is" : `${hits.length} matching roles are`} saved with no submission.` : ""}`;
  const also = !sent.length && others.length ? ` Different ${others.length === 1 ? "application" : "applications"} at the same firm: ${others.map(but).join("; ")}.` : "";
  const cycle = ask.cycle ? b.all("cycle").find((c) => [...years(ask.cycle)].some((y) => years(c.name).has(y)))?.id : undefined, limit = firm ? slots(b, firm.id, cycle) : null;
  return { answer: sent.length ? "yes" : maybe.length ? "unclear" : "no", say: [text + also, limitLine(limit)].filter(Boolean).join(" "), records: list.map(({ sent: _, numbered: __, facts: ___, ...r }) => ({ ...r, matches: ["exact", "firm"].includes(r.match) })), limit };
}

// Which application a piece of news belongs to. It names one only when the facts leave no
// other that could be meant. What is not saved about the others is not evidence against them,
// so an application with no office is still a possibility for news about Chicago.
export function place(b, ask, { stage, round, day, stated, state }) {
  const { firms, list } = matchRoles(b, ask), after = !["interest", "registered", "submitted"].includes(stage);
  const steps = (r) => (r.application ? stagesOf(b, r.application).filter((s) => s.state !== "canceled" && s.stage === stage && ((s.round ?? null) === (round ?? null) || !s.round || !round)) : []);
  const told = (r) => steps(r).some((s) => !stated || s.day === day), here = (r) => r.active || !!ask.cycle, over = (r) => !!r.application && !live(b.get("application", r.application));
  // Only something that was sent can be answered, and only something still open, unless this is
  // the same news again.
  const could = (r) => r.match !== "different" && here(r) && (!after || r.sent) && (!over(r) || told(r));
  const exact = list.filter((r) => r.match === "exact"), now = exact.filter(here), rivals = (x) => list.filter((r) => r !== x && (r.match === "exact" ? here(r) : could(r)));
  const one = (l) => (l.length === 1 ? l[0] : null), first = one(exact.filter((r) => r.numbered)) ?? one(now) ?? (now.length ? null : one(exact));
  // A finished or canceled interview belongs to the only one that was planned for that day.
  const planned = AHEAD.includes(stage) && ["done", "canceled"].includes(state) ? one([...now, ...(first ? rivals(first) : [])].filter((r, i, l) => l.indexOf(r) === i && steps(r).some((s) => s.state !== "done" && (stated ? s.day === day : state === "canceled")))) : null;
  const sure = first && (first.numbered || (stated && exact.length === 1 && told(first)) || !rivals(first).length) ? first : planned;
  const near = exact.length ? [...new Set([...now, ...(now.length ? [] : exact), ...list.filter((r) => r.match !== "exact" && could(r))])] : list.filter((r) => ["firm", "possible"].includes(r.match));
  return { hit: sure && here(sure) ? sure : null, old: sure && !here(sure) ? sure : null, firms, list, exact, near, rest: list.filter((r) => r.match === "different" && r.status !== "Not submitted"), could: list.filter(could) };
}

// One piece of news, whatever words it came in. "IB" and "Investment Banking Summer Analyst
// 2028", or "NYC" and "New York", give the same key. A day nobody stated is marked with "~".
export function newsKey(ask, { firm, stage, round, day, stated, state }) {
  const list = (s) => [...s].map((x) => x.slice(0, 12)).sort().join(","), k = kinds(`${ask.role ?? ""} ${ask.cycle ?? ""}`);
  return ["stage", firm, stage, round ?? "", (stated ? "" : "~") + day, `w=${list(topic(`${ask.role ?? ""} ${ask.team ?? ""} ${ask.division ?? ""}`))};o=${list(places(ask.office))};q=${list(codes(ask.requisition))};y=${list(years(ask.cycle ?? "", ask.role ?? ""))};l=${list(k.level)};s=${k.season ?? ""};k=${k.kind ?? ""};e=${["done", "canceled"].includes(state) && AHEAD.includes(stage) ? state : ""}`].join("|").slice(0, 200);
}
// Whether two keys are the same news: "same" when the second adds nothing, "more" when it adds
// a detail, and null when anything stated disagrees.
export function sameNews(x, y) {
  const parse = (key) => {
    const [, firm, stage, round, day, rest = ""] = String(key ?? "").split("|"), parts = Object.fromEntries((rest.includes("=") ? rest : `w=${[...topic(rest)]}`).split(";").map((p) => [p.split("=")[0], new Set((p.split("=")[1] ?? "").split(",").filter(Boolean))]));
    return { firm, stage, round, stated: !!day && !day.startsWith("~"), day: (day ?? "").replace("~", ""), plain: !rest.includes("="), parts };
  };
  const a = parse(x), c = parse(y), all = (p) => new Set(["w", "o", "q"].flatMap((k) => [...(p.parts[k] ?? [])])), within = (m, n) => [...m].every((v) => n.has(v));
  if (a.firm !== c.firm || a.stage !== c.stage || (a.round && c.round && a.round !== c.round)) return null;
  if (a.stated && c.stated ? a.day !== c.day : !a.day || !c.day || Math.abs(gap(a.day, c.day)) > 3) return null;
  if (a.plain || c.plain) return within(all(c), all(a)) ? "same" : within(all(a), all(c)) ? "more" : null;
  let more = false;
  for (const k of ["w", "o", "q", "y", "l", "s", "k", "e"]) {
    const [m, n] = [a.parts[k] ?? new Set(), c.parts[k] ?? new Set()];
    if (k === "e" ? [...m].join() !== [...n].join() : m.size && n.size && !within(m, n) && !within(n, m)) return null;
    if (["w", "o", "q", "y"].includes(k) && !within(n, m)) more = true;
  }
  return more ? "more" : "same";
}

// Finishing something also finishes what depends on it.
// "late" means he is confirming it afterwards, so the day it was finished is not known.
export function finish(b, type, id, today, late) {
  // A chat that took place is finished once he has thanked them.
  const r = b.get(type, id), set = type === "reply" ? { settled: true } : type === "moment" ? { spent: true } : type === "meeting" && r.state === "done" ? { thanked: true } : { state: type === "promise" ? "kept" : "done", ...(type === "assessment" && !late && { done_day: today }) }, out = [{ do: "edit", type, id, version: r.version, set }];
  // One assessment can count for several applications.
  if (type === "assessment") for (const u of b.where("assessment_use", "assessment", id)) for (const x of b.where("stage", "application", u.application)) if (x.stage === "assessment" && ["invited", "scheduled"].includes(x.state)) out.push({ do: "edit", type: "stage", id: x.id, version: x.version, set: { state: "done", ...(x.day > today && { day: today }) } });
  return out;
}

// Things that were meant to happen by now, with nothing to say whether they did. These are
// worked out from the records each time, so no assistant has to save them, two assistants
// cannot ask twice, and a read-only briefing can show them. "key" stays the same for as
// long as the doubt does.
export const unsettled = (b, today) => b.once("unsettled" + today, () => looseEnds(b, today));
// The start of a task that says he does the thing itself, not that he looks into it.
export const DOING = /^(finish|complete|do|take|submit|record|send in|sit)\b/i;
function looseEnds(b, today) {
  const out = [], edit = (type, r, set) => [{ do: "edit", type, id: r.id, version: r.version, set }];
  const push = (kind, type, r, day, prompt, known, choices, level = "normal") => out.push({ key: `${kind}|${r.id}|${day}`, kind, type, id: r.id, day, prompt, known, choices, level });
  for (const m of b.all("meeting")) if (m.state === "scheduled" && b.day(m) < today) {
    const who = b.where("meeting_person", "meeting", m.id).map((w) => b.get("person", w.person)?.name).filter(Boolean).join(" and ") || m.name || "them";
    push("happened", "meeting", m, b.day(m), `Did you talk with ${who} on ${shortDate(b.day(m))}?`, "The chat was scheduled. No note or later change says it took place.", [{ say: "Yes, it happened", changes: edit("meeting", m, { state: "done" }) }, { say: "No, it did not", changes: edit("meeting", m, { state: "canceled" }) }]);
  }
  for (const s of b.all("stage")) {
    const app = b.get("application", s.application), role = b.get("role", app?.role);
    if (!role || !live(app) || !["invited", "scheduled"].includes(s.state)) continue;
    const name = roleName(b, role), round = say(s.round ?? "interview").toLowerCase();
    if (s.stage === "interview" && s.state === "scheduled" && b.day(s) < today) push("happened", "stage", s, b.day(s), `Did the ${round} with ${name} happen on ${shortDate(b.day(s))}?`, "It was scheduled. Nothing says it was completed, so it does not count as completed.", [{ say: "Yes, it happened", changes: edit("stage", s, { state: "done" }) }, { say: "No, it was canceled", changes: edit("stage", s, { state: "canceled" }) }], "high");
    if (s.stage === "interview" && s.state === "invited" && gap(s.day, today) >= 4) push("finished", "stage", s, s.day, `Is there a date yet for the ${round} with ${name}?`, `The invitation came on ${shortDate(s.day)}. No date is saved.`, [], "high");
    if (["assessment", "case"].includes(s.stage) && gap(s.day, today) >= 7 && gap(s.day, today) <= 90 && !b.where("assessment_use", "application", app.id).some((u) => ["open", "unclear"].includes(b.get("assessment", u.assessment)?.state))) push("finished", "stage", s, s.day, `Did you finish the ${STAGES[s.stage].say.toLowerCase()} for ${name}?`, `It was requested on ${shortDate(s.day)}. Nothing says it was completed.`, [{ say: "Yes, it is done", changes: edit("stage", s, { state: "done" }) }, { say: "No, it lapsed", changes: edit("stage", s, { state: "canceled" }) }], "high");
  }
  for (const a of b.all("assessment")) if (a.state === "open" && a.due_day && b.day(a, "due_day", "due_at") < today && needed(b, a)) push("finished", "assessment", a, a.due_day, `Did you finish ${a.name}?`, `It was due on ${shortDate(b.day(a, "due_day", "due_at"))}. Nothing says it was completed.`, [{ say: "Yes, it is done", changes: finish(b, "assessment", a.id, today, true) }, { say: "No, it expired", changes: edit("assessment", a, { state: "expired" }) }], "high");
  // He took it, or it lapsed, and the records cannot tell which. After three months it no longer matters.
  for (const a of b.all("assessment")) if (a.state === "unclear" && needed(b, a)) {
    const first = b.where("assessment_use", "assessment", a.id).flatMap((u) => b.where("stage", "application", u.application)).filter((s) => ["assessment", "case"].includes(s.stage)).map((s) => s.day).sort()[0], day = a.due_day ?? first;
    if (day && gap(day, today) <= 90) push("finished", "assessment", a, day, `Did you finish ${a.name}?`, a.note ?? "Nothing says it was completed.", [{ say: "Yes, it is done", changes: finish(b, "assessment", a.id, today, true) }, { say: "Earlier results already count", changes: edit("assessment", a, { state: "waived" }) }, { say: "No, it lapsed", changes: edit("assessment", a, { state: "expired" }) }]);
  }
  for (const i of b.all("intro")) if (i.state === "offered" && gap(i.day, today) >= 14) {
    const giver = b.get("person", i.giver)?.name ?? "Someone", other = b.get("person", i.other)?.name ?? i.other_name ?? "someone";
    push("happened", "intro", i, i.day, `Did ${giver} introduce you to ${other}?`, `It was offered on ${shortDate(i.day)}. Nothing says it was made.`, [{ say: "Yes, it was made", changes: edit("intro", i, { state: "made" }) }, { say: "No, it is off", changes: edit("intro", i, { state: "declined" }) }], "low");
  }
  // They have talked since he promised something, so it may be settled.
  for (const p of b.all("promise")) if (p.state === "open" && p.who === "me" && p.person) {
    const met = b.where("meeting_person", "person", p.person).map((w) => b.get("meeting", w.meeting)).filter((m) => m && m.state === "done" && m.dated !== "by" && m.day > p.day && gap(m.day, today) >= 0 && gap(m.day, today) <= 30).map((m) => m.day).sort().at(-1);
    if (met) push("finished", "promise", p, met, `You talked with ${b.get("person", p.person)?.name} on ${shortDate(met)}. Did that settle your promise: ${p.what}?`, `You promised it on ${shortDate(p.day)}.`, [{ say: "Yes, it is done", changes: edit("promise", p, { state: "kept" }) }, { say: "No, still to do", changes: [] }]);
  }
  // He ticked off something to do for an application, and its one test is still open.
  for (const t of b.all("task")) if (t.state === "done" && t.application && live(b.get("application", t.application)) && DOING.test(t.name)) {
    const tests = b.where("assessment_use", "application", t.application).map((u) => b.get("assessment", u.assessment)).filter((a) => a?.state === "open");
    if (tests.length === 1) out.push({ key: `finished|${tests[0].id}|${t.id}`, kind: "finished", type: "assessment", id: tests[0].id, day: t.due_day ?? today, prompt: `You finished “${t.name}”. Is ${tests[0].name} done as well?`, known: "Both belong to the same application.", choices: [{ say: "Yes, it is done", changes: finish(b, "assessment", tests[0].id, today, true) }, { say: "No, still to do", changes: [] }], level: "high" });
  }
  for (const p of b.all("promise")) if (p.state === "open" && p.who === "them" && p.follow_day && gap(p.follow_day, today) >= 7) push("finished", "promise", p, p.day, `Did ${b.get("person", p.person)?.name ?? "they"} keep this promise: ${p.what}?`, `Promised on ${shortDate(p.day)}, to follow up by ${shortDate(p.follow_day)}.`, [{ say: "Yes, it is done", changes: edit("promise", p, { state: "kept" }) }, { say: "No, let it go", changes: edit("promise", p, { state: "dropped" }) }], "low");
  const rank = { high: 0, normal: 1, low: 2 };
  return out.sort((x, y) => rank[x.level] - rank[y.level] || x.day.localeCompare(y.day) || x.key.localeCompare(y.key));
}

// Everything worth knowing before talking to someone.
export function brief(b, id, today) {
  const p = b.get("person", id);
  if (!p) return null;
  const firm = b.get("firm", p.firm), seats = b.where("meeting_person", "person", id).map((s) => b.get("meeting", s.meeting)).filter(Boolean);
  const notes = [...b.where("note", "person", id)].sort((x, y) => byDay(y, x)), sent = [...b.where("attempt", "person", id)].sort(byDay), got = b.where("reply", "person", id);
  // Emails that arrived and were never answered, since the last reply or finished chat.
  const heard = [...got.filter((r) => r.kind === "personal").map((r) => r.day), ...seats.filter((m) => m.state === "done").map((m) => m.day)].sort().pop() ?? "";
  const quiet = sent.filter((a) => a.channel === "email" && a.day > heard && !bouncedMail(b, a)).length;
  const colleagues = p.firm ? b.where("person", "firm", p.firm).filter((x) => x.id !== id) : [];
  return {
    id, name: p.name, title: p.title, firm: firm?.name ?? null, team: p.team, office: p.office, relationship: say(p.strength), met_through: say(p.origin), shared: p.connection,
    last_contact: p.last_day, outreach: p.contact === "stop" ? "No more email" : p.contact === "paused" ? "Paused" : quiet >= 2 ? `${quiet === 2 ? "Two" : quiet} unanswered emails. Do not send ${quiet === 2 ? "a third" : "another"}` : "Open",
    details: b.where("contact", "person", id).filter((c) => c.status !== "old").map((c) => ({ kind: c.kind, value: c.value, status: c.status })),
    remember: p.remember, next_step: p.next, next_by: p.next_day,
    history: [...sent.map((a) => ({ day: a.day, what: `${a.channel === "email" ? say(a.step, "attempt") : { linkedin: "LinkedIn message", phone: "Phone call", in_person: "In person" }[a.channel] ?? "Message"}${a.step === "follow_up" && a.channel !== "email" ? ", follow-up" : ""}${a.delivery === "bounced" ? ", bounced" : ""}` })), ...got.map((r) => ({ day: r.day, what: r.kind === "personal" ? "Replied" : `${say(r.kind)} reply` })), ...seats.map((m) => ({ day: m.day, what: [m.state === "done" ? { interview: "Interview", event: "Group session" }[m.purpose] ?? "Talked" : say(m.state), m.name ?? say(m.purpose)].filter((x, i, l) => l.indexOf(x) === i).join(": ") }))].sort((x, y) => byDay(y, x)),
    notes: notes.map((n) => ({ day: n.day, kind: say(n.kind), text: n.body })),
    promises: b.where("promise", "person", id).filter((x) => x.state === "open").map((x) => ({ whose: say(x.who, "promise"), what: x.what, follow_up: x.follow_day })),
    introductions: [...b.where("intro", "giver", id).map((x) => ({ to: b.get("person", x.other)?.name ?? x.other_name, state: x.state, day: x.day })), ...b.where("intro", "other", id).map((x) => ({ from: b.get("person", x.giver)?.name, state: x.state, day: x.day }))],
    support: b.where("support", "person", id).map((x) => ({ kind: say(x.kind), day: x.day, note: x.note })),
    applications_at_firm: p.firm ? b.where("role", "firm", p.firm).map((r) => ({ role: r.name, office: r.office, cycle: b.get("cycle", r.cycle)?.name ?? null, status: applicationFor(b, r.id) ? STATUSES[applicationFor(b, r.id).status] : null })).filter((r) => r.status) : [],
    already_asked_there: colleagues.flatMap((x) => b.where("note", "person", x.id).filter((n) => n.kind === "asked").map((n) => ({ who: x.name, day: n.day, question: n.body }))),
    colleagues: colleagues.filter((x) => TIE[x.strength] >= 1).map((x) => ({ name: x.name, relationship: say(x.strength) })),
    as_of: today,
  };
}
