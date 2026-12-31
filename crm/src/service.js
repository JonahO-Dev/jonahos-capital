// What the assistants can do. JonahOS calls these inside Cloudflare, after it has
// checked its own sign-in and permissions. Nothing here has a public address.
import { AHEAD, ORDER, STAGES, STATUSES, TYPES, say, plain } from "../shared/model.js";
import { Refusal, isDay } from "../shared/rules.js";
import { answers, applied, applicationFor, book, brief, calendar, clockWords, finish, gap, instant, limitLine, live, findPeople, localDay, mainCycle, matchFirms, newsKey, nextMessage, opportunities, place, promises, roleKind, roleName, sameCode, sameNews, shift, shortDate, slots, source, stagesOf, todo, when } from "../shared/views.js";
import { LEVEL, doors, introductions, nextDate } from "../shared/network.js";
import { prepare } from "../shared/people.js";
import { first, pace, paceWords, planFor, rhythm, theChat, touch } from "../shared/relations.js";
import { feed, pending, settle } from "../shared/pending.js";
import { preps, prepCall } from "./coach.js";
import { kin, kinRows, newcomer } from "./kin.js";
import { archivedRoles, chosen, coded, commit, fromMail, kept, near, prepare as ready, removed, revision, some, stock } from "./store.js";

const FULL = ["firm", "person", "job", "tie", "role", "role_date", "application", "stage", "assessment", "assessment_use", "attempt", "reply", "meeting", "meeting_person", "intro", "promise", "task", "question", "cycle"];
const EVERY = ORDER.filter((t) => !TYPES[t].lazy && !TYPES[t].set);
const clip = (s, n = 400) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s);
const LIGHT = { light: true }, BUILD = typeof VERSION === "undefined" ? "" : VERSION;

// A question about one firm reads what bears on it, not the whole CRM. If a rule turns out to need
// a kind of record that was not loaded, everything is loaded and the work starts over, so loading
// too little can only cost time. It can never read as "nothing is saved".
export async function reading(db, zone, rows, use) {
  try { return await use(book(rows, zone, true)); }
  catch (e) {
    if (!e.missing) throw e;
    console.warn(JSON.stringify({ at: "crm", loaded: "everything", missing: e.missing }));
    return use(book(await some(db, EVERY, LIGHT), zone, true));
  }
}
// The firms he names, by name or by requisition number, with their whole family. A limit saved on
// a parent covers every firm under it, so the family is needed even for one role.
async function around(db, ask, types) {
  const { firm, cycle } = await some(db, ["firm", "cycle"], LIGHT);
  const named = ask.firm ? matchFirms(firm, ask.firm).map((x) => x.firm.id) : [], numbered = ask.requisition ? (await coded(db)).filter((r) => sameCode(r.requisition, ask.requisition)).map((r) => r.firm) : [];
  return { firm, cycle, ...(await near(db, types, family(firm, [...named, ...numbered]))) };
}
export function family(firms, ids) {
  const up = new Map(firms.map((f) => [f.id, f.parent])), under = new Map(), here = new Set();
  for (const f of firms) if (f.parent) under.set(f.parent, [...(under.get(f.parent) ?? []), f.id]);
  const down = (id) => { if (!here.has(id)) { here.add(id); (under.get(id) ?? []).forEach(down); } };
  for (let id of ids) { for (const seen = new Set(); up.get(id) && !seen.has(id); id = up.get(id)) seen.add(id); down(id); }
  return [...here];
}
// What is not known is left out, so an answer costs an assistant as little as possible to read.
const lean = (x) => (Array.isArray(x) ? x.map(lean) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, lean(v)])) : x);
export const call = async (db, tool, args, caller) => lean(await answer(db, tool, args, caller));
async function answer(db, tool, args, caller) {
  // Only Workers in this account get this far, so the first call may also create the tables.
  const set = await ready(db);
  if (set.restoring) throw new Refusal("restore", "A restore is in progress on the website.");
  if (preps(tool)) await stock(db, set);
  const today = localDay(new Date(), set.zone), rev = await revision(db), as_of = { as_of: today, records: set.records, revision: rev };
  // The morning list is worked out once per change and day. After that it is one row to read.
  const once = (name, types, make) => kept(db, name, [set.loaded ?? "", rev, today, set.zone, BUILD].join("|"), async () => reading(db, set.zone, await (types ? some(db, types, LIGHT) : kinRows(db, FULL)), make));
  const family = await kin(db, tool, args, { today, zone: set.zone, caller, as_of, once });
  if (family) return family;
  if (preps(tool)) return prepCall(db, tool, args, { today, rev, zone: set.zone, caller, set, as_of, once: (name, make) => kept(db, name, [set.loaded ?? "", rev, today, set.zone, BUILD].join("|"), make) });
  if (tool === "today") return { ...as_of, ...lastMail(set.mail), ...(await once("today", null, async (b) => {
    // Real dates first. Guesses and his own targets fill what room is left.
    const p = promises(b, today), all = calendar(b, today, shift(today, 14)), soon = [...all.filter((x) => x.tone !== "planned"), ...all.filter((x) => x.tone === "planned")].slice(0, 24).sort((x, y) => x.day.localeCompare(y.day));
    return {
      priorities: todo(b, today).slice(0, 5).map((t) => ({ do: t.title, why: t.why, due: t.day ?? null, record: t.open ?? t.id })),
      worth_applying: opportunities(b, today).slice(0, 5).map((o) => ({ role: `${o.firm}, ${o.name}`, office: o.office, score: o.score, why: o.reasons, record: o.id })),
      next_14_days: soon.map((x) => ({ day: x.day, time: x.at && clockWords(x.at, set.zone), what: x.what, title: x.title, overlaps_with: x.clash })),
      more_dates: Math.max(0, all.length - 24) || null,
      waiting_on_jonah: [...p.owe.map((x) => `Reply to ${x.name}, who wrote ${when(x.day, today)}`), ...p.mine.filter((x) => x.late).map((x) => `${x.what}, promised to ${x.name ?? "someone"} by ${x.follow}`)],
      waiting_on_others: p.theirs.map((x) => ({ who: x.name, what: x.what, follow_up: x.follow })),
      write_to: first(b, today, 8).filter((x) => !["reply", "promise"].includes(x.kind)).slice(0, 4).map((x) => ({ who: x.p.name, firm: b.get("firm", x.p.firm)?.name ?? null, why: x.why[0].say, could_say: clip(x.say[0]?.text, 240) ?? null, record: x.id })),
      saved_from_email: (await fromMail(db, shift(today, -2))).map((c) => ({ what: c.summary, email: c.reason?.replace(/^Source: Email, /, "") ?? null, change: c.seq })),
      introductions: introductions(b, today).slice(0, 3).map((i) => ({ firm: i.firm_name, ask: i.via_name, to_reach: i.to_name, why: i.reason, recorded: i.sure })),
      questions: feed(b, today),
    };
  })) };
  if (tool === "questions") {
    if (args.since === rev && args.day === today) return { ...as_of, unchanged: true };
    const all = await once("questions", FULL, (b) => feed(b, today, { urgent: 8, routine: 30 })), n = Math.min(30, Math.max(1, +args.routine || 5));
    return { ...as_of, ...all, routine: all.routine.slice(0, n), more: all.more + Math.max(0, all.routine.length - n) };
  }
  if (tool === "answer") return reply(db, args, caller, today, set.zone);
  if (tool === "person") {
    const { person, firm } = await some(db, ["person", "firm"], LIGHT);
    const found = /^C\d{4,}$/.test(args.name) ? person.filter((p) => p.id === args.name) : findPeople(person, args.name);
    const label = (p) => ({ record: p.id, name: p.name, firm: firm.find((f) => f.id === p.firm)?.name ?? null, title: p.title });
    if (found.length !== 1) return { ...as_of, found: found.length, say: found.length ? "More than one person matches. Ask the owner which one." : "Nobody by that name is in the CRM.", people: found.slice(0, 8).map(label) };
    const { id, firm: at } = found[0], here = "(SELECT id FROM roles WHERE firm = ?)";
    // Only what bears on this person, their firm, and his own news.
    const rows = await chosen(db, [["person", "firm = ?", at], ["person", "id = ?", id], ...["contact", "tie", "attempt", "reply", "meeting_person", "note", "promise", "support", "keep", "moment"].map((t) => [t, "person = ?", id]), ["moment", "firm = ?", at], ["note", "meeting IN (SELECT meeting FROM meeting_people WHERE person = ?)", id], ["note", "kind = 'asked' AND person IN (SELECT id FROM people WHERE firm = ?)", at], ["meeting", "id IN (SELECT meeting FROM meeting_people WHERE person = ?)", id], ["intro", "giver = ?", id], ["intro", "other = ?", id], ["meeting_person", "person IN (SELECT other FROM intros WHERE giver = ?)", id], ["meeting", "id IN (SELECT meeting FROM meeting_people WHERE person IN (SELECT other FROM intros WHERE giver = ?))", id], ["attempt", "person IN (SELECT other FROM intros WHERE giver = ?)", id], ["application", `role IN ${here}`, at], ["stage", `application IN (SELECT id FROM applications WHERE role IN ${here})`, at], ["stage", "day > ? AND stage IN ('interview', 'offer', 'accepted', 'selected')", found[0].last_day ?? "0"]]);
    const rest = await some(db, ["role", "application", "cycle"], LIGHT), fill = (t, light) => { const have = new Set((rows[t] ?? []).map((r) => r.id)); rows[t] = [...(rows[t] ?? []), ...light.filter((r) => !have.has(r.id))]; };
    fill("person", person); fill("role", rest.role); fill("application", rest.application);
    return reading(db, set.zone, { ...rows, firm, cycle: rest.cycle }, (b) => { const x = brief(b, id, today), r = prepare(b, id, today); return { ...as_of, found: 1, ...x, history: x.history.slice(0, 12), notes: x.notes.slice(0, 8).map((n) => ({ ...n, text: clip(n.text, 1200) })), why_this_relationship: r.why, how_met_detail: b.get("person", id).origin_note, next_chat: r.ahead && { day: b.day(r.ahead), time: r.ahead.at && clockWords(r.ahead.at, set.zone) }, last_chat: r.last && { day: r.last.day, about: clip(r.last_note?.body, 900) ?? "Nothing was written down about it." }, bring_up: r.bring.map((n) => n.text), your_news_since: r.news.map((n) => `${n.what}, ${shortDate(n.day)}`), advice_they_gave: r.advice.map((n) => clip(n.body, 600)), personal: r.personal.map((n) => clip(n.body, 400)), introduced_by: r.came.map((c) => `${c.name}, ${say(c.state, "intro").toLowerCase()}, ${shortDate(c.day, true)}`), promises: r.promises.map((m) => ({ record: m.id, whose: say(m.who, "promise"), what: m.what, follow_up: m.follow_day })), ...standingOf(b, id, today) }; });
  }
  if (tool === "applied") return reading(db, set.zone, await around(db, args, ["role", "application", "stage"]), (b) => ({ ...as_of, ...applied(b, args) }));
  if (tool === "find") return reading(db, set.zone, args.firm ? await around(db, { firm: args.firm }, ["role", "role_date", "application", "stage", "person", "intro", "job", "tie"]) : await some(db, ["firm", "role", "role_date", "application", "stage", "cycle"], LIGHT), (b) => ({ ...as_of, ...look(b, args, today) }));
  if (tool === "log") return log(db, args, caller, today, set.zone);
  throw new Refusal("tool", "Unknown tool.");
}

// How he keeps in touch with one person, and what is new with them.
const standingOf = (b, id, today) => { const p = b.get("person", id), k = planFor(b, id), r = rhythm(b, p), last = touch(b, id).last; return { keep_in_touch: { how_often: `${paceWords(r)}${r.set || !r.weeks ? "" : ", because of how close they are"}`, next: r.weeks && last ? shift(last, r.weeks * 7) : null, what_they_are: k?.circle ? say(k.circle, "keep") : null, why_they_matter: k?.why ?? null, good_moment: pace(b, id, today).ok, timing: pace(b, id, today).say }, their_news: b.all("moment").filter((m) => !m.spent && (m.person === id || (m.firm && m.firm === p.firm))).map((m) => ({ record: m.id, what: m.what, day: m.day, link: m.url })) }; };

// When the email script last worked, and whether it still gets the text of his emails.
function lastMail(value) {
  const on = value && JSON.parse(value);
  return on ? { email: { last_checked: on.at, newest: on.newest, ...(on.newest && (!on.text || Date.parse(on.newest) - Date.parse(on.text) > 432e5) && { say: `The text of his emails has not arrived since ${on.text ?? "the start"}. Until it does, only their subjects are read.` }) } } : {};
}

// The last thing that happened. A step that is only booked says so, and once an application
// has ended, a round that was still ahead no longer counts.
function lastStep(b, x) {
  const s = stagesOf(b, x.id).filter((s) => s.state === "done" || (s.state !== "canceled" && live(x))).at(-1);
  if (!s) return null;
  const name = s.round ? say(s.round) : STAGES[s.stage].say;
  return s.state === "done" ? `${name}, ${s.dated === "by" ? "by " : ""}${s.day}` : s.state === "invited" ? `${name} invitation, ${s.day}` : `${name} ${s.stage === "interview" ? "booked" : "planned"} for ${s.day}`;
}

// One firm in full, or a list of applications by status.
function look(b, a, today) {
  const line = (r) => { const x = applicationFor(b, r.id), n = nextDate(b, r, today); return { record: r.id, firm: b.get("firm", r.firm)?.name, role: r.name, office: r.office, group: r.team, cycle: b.get("cycle", r.cycle)?.name ?? null, status: x ? STATUSES[x.status] : "Not applied", submitted: x?.sent_day ?? null, latest_step: x ? lastStep(b, x) : null, next_date: n && `${n.what} ${n.day}${n.sure ? "" : ", estimate only"}`, next_step: x?.next ?? null }; };
  const cycle = a.cycle ? b.all("cycle").find((c) => plain(c.name).includes(plain(a.cycle)))?.id : null, fits = (r) => (!cycle || r.cycle === cycle) && (!a.status || (applicationFor(b, r.id)?.status ?? "none") === a.status);
  if (!a.firm) {
    const main = cycle ?? mainCycle(b)?.id, every = b.all("role").filter((r) => !main || r.cycle === main), all = every.filter(fits), order = ["offer", "interview", "assessment", "submitted", "planned", "joined", "rejected", "closed"];
    const rows = all.map(line).sort((x, y) => (y.submitted ?? "").localeCompare(x.submitted ?? "") || x.firm.localeCompare(y.firm));
    return { cycle: b.get("cycle", main)?.name ?? null, counts: Object.fromEntries(order.map((s) => [STATUSES[s], every.filter((r) => applicationFor(b, r.id)?.status === s).length]).filter(([, n]) => n)), roles: rows.slice(0, 25), more: Math.max(0, rows.length - 25) };
  }
  const hits = matchFirms(b.all("firm"), a.firm), f = hits.filter((h) => h.how === "sure").length === 1 ? hits.find((h) => h.how === "sure").firm : null;
  if (!f) return { found: hits.length, say: hits.length > 1 ? "More than one firm could fit. Ask the owner which one." : hits.length ? "No firm is saved under exactly that name. This one could be it. Ask the owner." : "That firm is not in the CRM.", firms: hits.slice(0, 6).map((h) => h.firm.name) };
  const people = b.where("person", "firm", f.id).filter((p) => LEVEL[p.strength] >= 0).sort((x, y) => LEVEL[y.strength] - LEVEL[x.strength] || (y.last_day ?? "").localeCompare(x.last_day ?? "")), roles = b.where("role", "firm", f.id).filter(fits).map(line);
  return { found: 1, record: f.id, firm: f.name, kind: say(f.kind), tier: f.tier, limit: limitLine(slots(b, f.id)) || null, roles: roles.slice(0, 25), people_you_know: people.slice(0, 12).map((p) => ({ record: p.id, name: p.name, title: p.title, group: p.team, office: p.office, relationship: say(p.strength), last_contact: p.last_day })), more_people: Math.max(0, people.length - 12), ways_in: doors(b, f.id, today).map((i) => ({ ask: i.via_name, to_reach: i.to_name, why: i.reason, recorded: i.sure })) };
}

// His answer to one open question, in the words of a choice, as "later", or in his own words.
const reply = async (db, a, who, today, zone) => reading(db, zone, await some(db, FULL, LIGHT), (b) => replyTo(db, b, a, who, today));
async function replyTo(db, b, a, who, today) {
  const id = String(a.question ?? "");
  if (a.later && !(isDay(a.later) && a.later > today)) throw new Refusal("value", "Ask again on a date after today, as YYYY-MM-DD.");
  const got = settle(b, today, id, { choice: a.choice, later: a.later, words: clip(a.words, 1000) }), about = { question: id };
  if (got.gone) return { saved: false, settled: true, ...about, say: "That question is no longer open. Something else already settled it." };
  if (got.his) return { saved: false, ...about, say: "Only the owner can accept or decline an offer, and only on the website. It stays at the top of his list until he does." };
  if (got.already) return { saved: false, already_saved: true, ...about, say: `The owner already answered this: ${got.already.answer ?? "closed"}.` };
  if (got.unclear) return { saved: false, ...about, choices: got.unclear, say: "Use one of these choices exactly, or pass his own words." };
  // The same answer sent twice is saved once.
  const mark = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([id, a.choice, a.later, a.words, today]))), request = "answer-" + Array.from(new Uint8Array(mark), (x) => x.toString(16).padStart(2, "0")).join("").slice(0, 40);
  const r = await commit(db, { request, ...got, who, day: today, reason: a.source ? `Source: ${clip(a.source, 200)}` : null }), left = pending(b, today).filter((q) => q.id !== id);
  return { saved: !r.repeated, already_saved: !!r.repeated, ...about, summary: r.summary, change: r.seq, still_open: left.length, ...(a.words && { say: "Saved in his words. If they change a record, log that change too." }) };
}

// One way to save and one way to ask, for news that may reach the CRM more than once. "request" is
// the number of the event itself, and "number" the same for its question.
export function desk(db, b, { who, today, request, number, reason, source, text, none = "None of these" }) {
  const took = (summary) => ({ saved: false, already_saved: false, removed: true, summary, records: [], say: "The owner removed this on the website after it was saved. Nothing was changed. If it was right after all, he can bring it back from History." });
  const send = async (changes, more, as = request, summary) => {
    const r = await commit(db, { request: as, changes, reason, who, day: today, summary });
    // He took this back once. Saving it again is his decision, not an assistant's.
    if (r.repeated && r.undone) return took(r.summary);
    return { saved: !r.repeated, already_saved: !!r.repeated, summary: r.summary, change: r.seq, records: r.rows.map((x) => ({ type: x.type, record: x.row.id, version: x.row.version })), ...more };
  };
  // One event is asked about once, whichever assistant notices it, in whatever words, and even
  // after it is answered. A later report that adds a detail sharpens the same question.
  const ask = async ({ kind, prompt, about, choices, known, fits, level = "normal", by_day, person, application }) => {
    const options = [...choices.slice(0, 8), { say: none, changes: [] }], evidence = clip([known, reason].filter(Boolean).join("\n"), 1900);
    const back = (q) => ({ saved: false, asked: q?.prompt ?? clip(prompt), choices: q ? JSON.parse(q.choices ?? "[]").map((o) => o.say) : options.map((o) => o.say), known, say: "Nothing was changed. Ask the owner, then log it again with the missing detail, or he can answer on the Questions page." });
    const again = (q) => ({ ...back(q), already_asked: true, question: q.id, ...(q.state !== "open" && { say: `The owner already answered this: ${q.answer ?? "closed"}. Nothing was changed. If this is about another application, log it again with the office, role or requisition that sets it apart.` }) });
    const touches = (list) => new Set((list ?? []).flatMap((c) => c.changes.flatMap((x) => [x.set?.application, x.set?.role, x.type === "stage" ? x.id : null])).filter((x) => x && !x.startsWith("@")));
    for (const q of b.all("question")) {
      const news = q.about === about ? "same" : sameNews(q.about, about);
      if (news === "same") return again(q);
      if (news !== "more") continue;
      if (q.state === "open") {
        await send([{ do: "edit", type: "question", id: q.id, version: q.version, about: clip(about, 200), choices: options, set: { prompt: clip(prompt), evidence: clip(`${evidence}\nEarlier report: ${q.evidence ?? q.prompt}`, 1900) } }], {}, "ask-" + number);
        return { ...back(), already_asked: true, question: q.id };
      }
      // His answer stands while it still fits what is now known.
      const said = JSON.parse(q.choices ?? "[]").find((c) => c.say === q.answer), here = fits ? new Set(fits) : touches(options);
      if (said?.changes.length && [...touches([said])].some((x) => here.has(x))) return again(q);
    }
    try {
      const made = await send([{ do: "add", type: "question", about: clip(about, 200), set: { kind, prompt: clip(prompt), detail: clip(text, 1500), evidence, level, by_day, person, application, state: "open", topic: "recruiting", source: clip(source, 400) }, choices: options }], {}, "ask-" + number);
      return made.removed ? made : { ...made, ...back(), question: made.records.find((r) => r.type === "question")?.record };
    } catch (e) {
      // Another assistant asked the same thing at the same moment.
      if (e.code !== "duplicate" || e.more.type !== "question") throw e;
      return again((await some(db, ["question"])).question.find((q) => q.id === e.more.id));
    }
  };
  return { send, ask, took };
}

// Turns one plain event into the records it means. It saves only when every fact given
// agrees with one record. Anything else becomes a question, and nothing is changed.
async function log(db, a, who, today, zone) {
  const got = await reading(db, zone, await bearing(db, a), (b) => logTo(db, b, a, who, today, zone));
  // An assistant that read an email for him names its key in the source. That settles the question
  // its subject had raised, whatever became of the news itself.
  const { question = [] } = a.source ? await chosen(db, [["question", "state = 'open' AND kind = 'unread' AND about GLOB 'mail|??????*' AND instr(?, substr(about, 6)) > 0", a.source]]) : {};
  for (const q of question) await commit(db, { request: `read-${q.id}-${q.version}`, who, day: today, reason: `Source: ${clip(a.source, 200)}`, changes: [{ do: "edit", type: "question", id: q.id, version: q.version, set: { state: "answered", answer: "An assistant read the email" } }] });
  return question.length ? { ...got, email_read: true } : got;
}
// What one event can touch. An assessment can count for applications at several firms.
async function bearing(db, a) {
  if (a.event === "task") return some(db, ["firm", "person", "role", "application", "cycle", "question"], LIGHT);
  if (["note", "chat", "sent", "reply"].includes(a.event)) return some(db, ["firm", "person", "cycle", "question", "attempt", "reply", "meeting", "meeting_person", "intro", ...(a.event === "note" && (a.role || a.requisition) ? ["role", "application", "stage"] : [])], LIGHT);
  if (a.event !== "stage") return {};
  if (a.stage === "assessment") return some(db, ["firm", "role", "application", "stage", "cycle", "assessment", "assessment_use", "question"], LIGHT);
  return { ...(await around(db, a, ["role", "application", "stage"])), ...(await some(db, ["question"], { ...LIGHT, only: { question: "about LIKE 'stage|%'" } })) };
}
async function logTo(db, b, a, who, today, zone) {
  const about = ["note", "chat", "sent", "reply"].includes(a.event);
  const day = a.day ?? today, reason = a.source ? `Source: ${clip(a.source, 200)}` : null;
  // The same event sent twice makes the same number, so it is saved once.
  const mark = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([a.event, a.firm, a.role, a.office, a.team, a.requisition, a.person, a.stage, a.round, a.text, day, ...[a.division, a.cycle, a.state, a.note_kind].map((x) => x ?? null), ...(a.channel || a.route ? [a.channel, a.route] : []), ...(a.time || a.due || a.test ? [a.time, a.due, a.test] : [])])));
  const number = Array.from(new Uint8Array(mark), (x) => x.toString(16).padStart(2, "0")).join(""), request = "log-" + number;
  const { send, ask, took } = desk(db, b, { who, today, request, number, reason, source: a.source, text: a.text });
  // The exact time, in the zone it was given in. For a test it belongs to the deadline.
  const on = a.due ?? a.day, clock = a.time ? (on ? instant(on, a.time, zone) : null) : null;
  if (a.time && !clock) throw new Refusal("value", on ? "Give the time with its zone, such as 3:00 PM ET." : "Give the date that time belongs to.");
  if (a.due && !isDay(a.due)) throw new Refusal("value", "Give the deadline as YYYY-MM-DD.");
  if (a.event === "task") {
    // Who or what it is about is linked when one record fits. Otherwise the words stay in the task.
    const people = a.person ? findPeople(b.all("person"), a.person) : [], firms = a.firm ? matchFirms(b.all("firm"), a.firm).filter((x) => x.how === "sure") : [], roles = a.role && a.firm ? place(b, a, { stage: "submitted", round: null, day: on ?? today, stated: false, state: "done" }).exact : [];
    const link = { person: people.length === 1 ? people[0].id : null, firm: firms.length === 1 ? firms[0].firm.id : null, role: roles.length === 1 ? roles[0].role : null, application: roles.length === 1 ? roles[0].application ?? null : null };
    return send([{ do: "add", type: "task", set: { name: clip(a.text, 200), detail: a.text?.length > 200 ? a.text : null, due_day: on, due_at: clock, kind: a.due || clock ? "deadline" : "follow_up", state: "open", level: a.priority ?? "normal", ...link } }], (a.person && !link.person) || (a.role && !link.role) ? { say: "Saved without a link, because no single saved record fits that name." } : {});
  }

  if (about) {
    const people = a.person ? findPeople(b.all("person"), a.person) : [], firms = a.firm ? matchFirms(b.all("firm"), a.firm) : [], at = new Set(firms.map((x) => x.firm.id));
    if (a.event !== "note" && !a.person) throw new Refusal("value", "Name the person.");
    if (["sent", "reply"].includes(a.event) && day > today) throw new Refusal("value", "That date is still ahead.");
    const add = (type, set, more) => ({ do: "add", type, set, ...more }), from = clip(a.source, 400);
    // Only a real conversation counts as contact. Something he read or heard does not.
    // A note that names a role belongs to that application, when exactly one fits.
    const jobs = a.event === "note" && a.firm && (a.role || a.requisition) ? place(b, a, { stage: "submitted", round: null, day, stated: false, state: "done" }).exact : [], application = jobs.length === 1 ? jobs[0].application ?? null : null;
    const kind = a.note_kind ?? "general", note = (set) => add("note", { kind, body: a.text, day, source: from, ...(application && { application }), ...set });
    const make = (set, route = a.route) => {
      if (a.event === "note") return [note(set)];
      if (a.event === "reply") return [add("reply", { person: set.person, attempt: answers(b, set.person, day), kind: "personal", day, note: clip(a.text, 600), source: from })];
      if (a.event === "sent") { const n = nextMessage(b, set.person, today), channel = a.channel ?? "email"; return [add("attempt", { person: set.person, channel, step: channel === "email" ? n.step : "fresh", follows: channel === "email" ? n.follows : null, route: route ?? n.route, cycle: n.cycle, day, delivery: "sent", subject: clip(a.text, 200), source: from })]; }
      const state = a.state === "scheduled" || day > today ? "scheduled" : a.state === "canceled" ? "canceled" : "done", chat = theChat(b, set.person, { day, at: clock, state, today, source: from });
      return [...chat.changes, ...(a.text ? [note({ ...set, kind: state === "done" ? "conversation" : "next", meeting: chat.ref })] : [])];
    };
    const label = (p) => `${p.name}, ${b.get("firm", p.firm)?.name ?? "no firm saved"}`, key = `note|${plain(a.person)}|${plain(a.firm)}|${request.slice(4, 24)}`, thing = { note: "note", chat: "chat", sent: "message", reply: "reply" }[a.event];
    // A given firm has to be the person's own. Part of a name is not enough to be sure either.
    const whole = (p) => plain(a.person).split(" ").every((w) => plain(p.name).split(" ").includes(w));
    const fits = people.filter((p) => whole(p) && (!a.firm || at.has(p.firm)));
    if (a.person && fits.length === 1 && (people.length === 1 || people.filter(whole).length === 1 || a.firm)) {
      const p = { person: fits[0].id, firm: fits[0].firm };
      // How a first message came about is never assumed. A wrong guess would credit cold outreach.
      if (a.event === "sent" && !a.route && !nextMessage(b, p.person, today).route) return ask({ kind: "missing", about: `sent|${p.person}|${day}`, prompt: `How did your message to ${fits[0].name} on ${shortDate(day)} come about?`, known: "Nothing saved says how it started.", person: p.person, choices: ["cold", "named", "introduction", "event", "existing"].map((r) => ({ say: { cold: "Cold", named: "I named someone we both know", introduction: "Someone introduced us", event: "We met at an event", existing: "I already knew them" }[r], changes: make(p, r) })) });
      return send(make(p));
    }
    if (a.person && people.length && !a.is_new) return ask({ kind: "same_person", about: key, prompt: a.event === "note" ? `Which ${a.person} is this note about?` : `Which ${a.person} is this ${thing} with?`, known: people.length > 1 ? `${people.length} people match that name.` : a.firm && !at.has(people[0].firm) ? `${people[0].name} is saved at ${b.get("firm", people[0].firm)?.name ?? "no firm"}, not ${a.firm}.` : `Only part of the name matches ${people[0].name}.`, choices: people.map((p) => ({ say: label(p), changes: make({ person: p.id, firm: p.firm }) })) });
    if (!a.person && firms.length === 1 && firms[0].how === "sure") return send(make({ firm: firms[0].firm.id }));
    if (!a.person && firms.length) return ask({ kind: "conflict", about: key, prompt: `Which firm is this note about? It says ${a.firm}.`, known: `${firms.length} saved ${firms.length === 1 ? "firm is" : "firms are"} close to that name.`, choices: firms.map((x) => ({ say: x.firm.name, changes: make({ firm: x.firm.id }) })) });
    // Someone he has never saved. An assistant says so on purpose, so a misspelled name is not added.
    if (a.person && a.is_new) {
      const made = newcomer(b, a), p = { person: "@person", firm: made.firm };
      const event = a.event === "note" ? [note(p)] : a.event === "reply" ? [add("reply", { person: "@person", kind: "personal", day, note: clip(a.text, 600), source: from })] : a.event === "sent" ? (a.route ? [add("attempt", { person: "@person", channel: a.channel ?? "email", step: "first", route: a.route, cycle: mainCycle(b)?.id ?? null, day, delivery: "sent", subject: clip(a.text, 200), source: from })] : null) : (() => { const state = a.state === "scheduled" || day > today ? "scheduled" : a.state === "canceled" ? "canceled" : "done"; return [add("meeting", { name: a.person, purpose: "networking", came_from: made.came_from, day, at: clock, state, source: from }, { as: "chat" }), add("meeting_person", { meeting: "@chat", person: "@person" }), ...(a.text ? [note({ ...p, kind: state === "done" ? "conversation" : "next", meeting: "@chat" })] : [])]; })();
      if (!event) throw new Refusal("value", "Say how this first message came about, with route.");
      return send([...made.changes, ...event], { say: `${a.person} is new in the CRM.` });
    }
    throw new Refusal("unknown", `${a.person ?? a.firm ?? "That name"} is not in the CRM.${a.person ? ` If this is someone new, send it again with is_new, and with the firm${a.firm ? "" : " if it is known"}. Check the spelling first.` : ""}`);
  }

  if (a.event === "stage") return stage(b, { ...a, day, at: clock }, a.day, today, { send, ask, before: takenBack(db, a.stage, took), undone: roleBack(db, took) });
  throw new Refusal("event", "Unknown event.");
}
// A step he removed is not saved again when the same news comes in from somewhere else.
export const takenBack = (db, stage, took) => async (role, round, day, near) => {
  const old = (await removed(db, role, stage)).find((s) => (s.round ?? null) === round && (near ? Math.abs(gap(s.day, day)) <= 3 : s.day === day));
  return old && took(`${say(old.stage)}, ${shortDate(old.day, true)}`);
};

// Nor is a role that he archived added again.
const roleBack = (db, took) => async (firm, name, office) => { const old = (await archivedRoles(db, firm)).find((r) => plain(r.name) === plain(name) && plain(r.office) === plain(office)); return old && took(old.name); };

const WORD = { submitted: "submission", receipt: "receipt", registered: "registration", assessment: "assessment", case: "case study", interview: "interview", offer: "offer", rejected: "rejection", withdrawn: "withdrawal" };
// An email adds a few things of its own: "step" has what only it knows, such as its key, "pick" is the
// role it was matched to with its own evidence, and "more" gives what else to save with the step.
export async function stage(b, a, given, today, { send, ask, before, undone = async () => null }) {
  if (!Object.hasOwn(STAGES, a.stage ?? "")) throw new Refusal("value", "Choose a stage.");
  if (["accepted", "declined"].includes(a.stage)) throw new Refusal("owner", "Only the owner can accept or decline an offer, and only on the website.");
  if (!a.firm && !a.requisition) throw new Refusal("value", "Name the firm or the requisition number.");
  const round = a.stage === "interview" ? a.round ?? null : null, day = a.day, open = AHEAD.includes(a.stage);
  // An interview is completed only when someone says so. A date in the past is not proof.
  const state = !open ? "done" : a.state ?? (a.stage !== "interview" ? "scheduled" : given ? "scheduled" : "invited");
  if (state === "done" && day > today) throw new Refusal("value", "That date is still ahead, so it cannot be done yet.");
  if (!open && a.state && a.state !== "done") throw new Refusal("value", `${STAGES[a.stage].say}: this step has either happened or not.`);
  const event = { stage: a.stage, round, day, stated: !!given, state }, placed = place(b, a, event), { old, firms, list, exact, near, rest } = placed, hit = (a.pick && list.find((r) => r.role === a.pick)) || placed.hit;
  const what = `${round ? `${say(round)} ` : ""}${WORD[a.stage] ?? STAGES[a.stage].say.toLowerCase()}`.trim().toLowerCase(), where = firms[0]?.firm.name ?? list[0]?.firm ?? a.firm ?? `requisition ${a.requisition}`;
  const facts = [a.firm, a.role, a.team, a.division, a.office, a.requisition && `requisition ${a.requisition}`, a.cycle].filter(Boolean).join(", ");
  const about = newsKey(a, { firm: firms[0]?.firm.id ?? (new Set(list.map((r) => r.firm)).size === 1 ? b.get("role", list[0].role).firm : plain(a.firm ?? a.requisition)), ...event });
  const exam = ["assessment", "case"].includes(a.stage), step = { stage: a.stage, round, day, state, certainty: "reported", note: a.step ? a.text : clip(a.text, 600), ...(a.stage === "interview" && a.at && { at: a.at }), ...a.step };
  // What he says about a new step stays beside it. When that is more than fits there, or the step was
  // saved before and has words of its own, all of it is kept as a note on the application.
  const told = a.step ? null : a.text?.trim() || null, noteOn = (application, firm) => ({ do: "add", type: "note", set: { kind: "general", body: told, day: day > today ? today : day, application, firm, source: clip(a.source, 400) } }), whole = (application, firm) => (told?.length > 600 ? [noteOn(application, firm)] : []);
  const mark = (s, set) => [{ do: "edit", type: "stage", id: s.id, version: s.version, set: { ...set, ...(round && !s.round && { round }) } }, ...(told ? [noteOn(s.application, firmAt(s.application))] : [])], firmAt = (app) => b.get("role", b.get("application", app)?.role)?.firm ?? null;
  // A test with a name or a deadline of its own. Without either, the rules list one under the firm's name.
  const testOf = (ref, firm) => (!exam || a.step || !["invited", "scheduled"].includes(state) || !(a.test || a.due) ? [] : [{ do: "add", type: "assessment", as: "test", set: { name: clip(a.test ? (firm && !plain(a.test).includes(plain(firm)) ? `${a.test}, ${firm}` : a.test) : `${STAGES[a.stage].say}, ${firm ?? a.firm}`, 120), state: "open", due_day: a.due ?? (state === "scheduled" && day >= today ? day : null), due_at: a.at ?? null, note: clip(a.text, 600), source: clip(a.source, 400) } }, { do: "add", type: "assessment_use", set: { assessment: "@test", application: ref } }]);
  const make = (r, as = "app") => { const at = b.get("role", r.role)?.firm ?? null; return r.application ? [{ do: "add", type: "stage", set: { application: r.application, ...step } }, ...testOf(r.application, r.firm), ...whole(r.application, at)] : [{ do: "add", type: "application", as, set: { role: r.role, route: "unknown" } }, { do: "add", type: "stage", set: { application: "@" + as, ...step } }, ...testOf("@" + as, r.firm), ...whole("@" + as, at)]; };
  // The name is in the label already, so "role is ..., not ..." would only say it twice.
  const label = (r) => { const why = r.why.filter((x) => !/^role is /.test(x)); return [r.name, r.office, r.requisition, r.active ? null : r.cycle, r.status === "Not submitted" ? "not submitted" : null, a.step && r.submitted ? `sent ${shortDate(r.submitted)}` : null].filter(Boolean).join(", ") + (why.length ? ` (${why.join("; ")})` : ""); };
  const question = (more) => ask({ kind: "which_role", about, level: a.stage === "interview" || a.stage === "offer" ? "high" : "normal", by_day: a.stage === "interview" && day > today ? day : null, fits: near.flatMap((r) => [r.role, r.application]), ...more });

  if (!hit) {
    // Only an application that was sent can be rejected or invited, but it may be missing here.
    const later = !["interest", "registered", "submitted"].includes(a.stage), pool = [...near.filter((r) => !later || r.status !== "Not submitted"), ...near.filter((r) => r.status === "Not submitted"), ...rest].filter((r, i, l) => l.findIndex((x) => x.role === r.role) === i), running = a.step ? pool.filter((r) => r.application && live(b.get("application", r.application))) : [];
    // An email about an application is about one that is still running, if there is one.
    if (running.length) pool.splice(0, pool.length, ...running);
    const firm = firms.find((x) => x.how === "sure")?.firm, year = String(a.cycle ?? "").match(/\b20\d\d\b/)?.[0], cycle = a.cycle ? b.all("cycle").find((c) => plain(c.name) === plain(a.cycle))?.id ?? (year && b.all("cycle").find((c) => c.name.includes(year) && c.kind === "summer")?.id) : mainCycle(b)?.id;
    // A receipt that names a role in full, where every saved role has another name, is simply a new
    // application. So is anything he says is new. Every other doubt is still his to settle.
    const added = (at, more = []) => [...more, { do: "add", type: "role", as: "role", set: { firm: at, cycle, name: a.role, kind: roleKind(a.role), team: a.team, division: a.division, office: a.office, requisition: a.requisition, eligible: "unclear", source: clip(a.source, 400) } }, { do: "add", type: "application", as: "app", set: { role: "@role", route: "unknown" } }, { do: "add", type: "stage", set: { application: "@app", ...step } }, ...testOf("@app", firm?.name ?? a.firm), ...whole("@app", at)];
    if (!a.step && a.role && a.firm && (!a.cycle || cycle)) {
      const sent = ["registered", "submitted", "receipt"].includes(a.stage), clear = firm && !near.length && !exact.length && list.every((r) => r.why.some((x) => /^role is /.test(x)));
      if (clear && (sent || a.is_new)) return (await undone(firm.id, a.role, a.office)) ?? send(added(firm.id), { new_role: `${firm.name}, ${a.role}` });
      if (a.is_new && !firms.length) return send(added("@firm", [{ do: "add", type: "firm", as: "firm", set: { name: a.firm } }]), { new_role: `${a.firm}, ${a.role}`, say: `${a.firm} is new in the CRM.` });
    }
    const fresh = a.fresh ? [{ say: clip(`Another one, not saved yet: ${[a.role, a.office, a.requisition].filter(Boolean).join(", ")}`, 160), changes: a.fresh }] : firm && a.role && !exact.length && ["registered", "submitted", "receipt", "assessment", "case", "interview", "offer", "rejected"].includes(a.stage) && !a.cycle ? [{ say: `A role that is not saved yet: ${[a.role, a.office, a.requisition].filter(Boolean).join(", ")}`, changes: [{ do: "add", type: "role", as: "role", set: { firm: firm.id, cycle, name: a.role, kind: roleKind(a.role), team: a.team, division: a.division, office: a.office, requisition: a.requisition, eligible: "unclear" } }, { do: "add", type: "application", as: "app", set: { role: "@role", route: "unknown" } }, { do: "add", type: "stage", set: { application: "@app", ...step } }, ...testOf("@app", firm.name), ...whole("@app", firm.id)] }] : [];
    if (!pool.length && !fresh.length) throw new Refusal("unknown", a.step ? `No ${a.firm ?? ""} role matches ${facts}.` : `No ${a.firm ?? ""} role matches ${facts}. If it is not saved yet, send this again with is_new, the firm and the role's full title.`);
    const gaps = near.filter((r) => r.match !== "exact").slice(0, 3).map((r) => r.why.join("; ")).filter(Boolean).join(". ");
    const known = old ? `The only fit is from ${old.cycle ?? "another cycle"}, not the current cycle.` : exact.length > 1 ? `${exact.length} saved roles fit: ${facts}.` : exact.length ? `One saved role fits, and another one could: ${gaps || "nothing saved rules it out"}.` : near.some((r) => r.match === "firm") ? "No role was named, so it does not say which application it is." : near.length ? `Not enough to be sure: ${gaps || "more than one role could fit"}.` : !rest.length ? `No application is saved at ${where}.` : `No saved application fits ${facts}. ${rest.length === 1 ? "The one application there differs" : "The applications there differ"}: ${rest.slice(0, 3).map((r) => r.why.join("; ")).join(". ")}.`;
    // One email can turn down two applications at once.
    const two = near.filter((r) => r.application && r.status !== "Not submitted" && live(b.get("application", r.application))), both = two.length === 2 && ["receipt", "rejected", "withdrawn"].includes(a.stage) ? [{ say: "Both of them", changes: two.flatMap((r) => make(r)) }] : [];
    const said = a.step && (a.role || a.requisition) ? [a.role, a.office, a.requisition && `requisition ${a.requisition}`].filter(Boolean).join(", ") : facts;
    return question({ prompt: `Which ${a.firm ?? where} role is this ${what} for? It says: ${said}.`, known, choices: [...pool.slice(0, 7 - both.length).map((r) => ({ say: clip(label(r), 160), changes: [...make(r), ...(a.more?.(r) ?? [])] })), ...both, ...fresh] });
  }

  const app = b.get("application", hit.application), why = { matched: { role: `${hit.firm}, ${hit.name}${hit.office ? `, ${hit.office}` : ""}`, record: hit.role } }, only = (prompt, known, choices, more) => question({ kind: "conflict", prompt, known, choices, application: app?.id, ...more });
  // If this event was asked about before, saving it properly answers that question too.
  const close = b.all("question").filter((q) => q.state === "open" && q.kind === "which_role" && sameNews(q.about, about) && JSON.parse(q.choices ?? "[]").some((c) => c.changes.some((x) => (app && x.set?.application === app.id) || x.set?.role === hit.role)))
    .map((q) => ({ do: "edit", type: "question", id: q.id, version: q.version, set: { state: "answered", answer: `Recorded for ${clip(hit.name, 200)}` } }));
  const done = (changes) => send([...changes, ...(a.more?.(hit) ?? []), ...close], why), fresh = async () => (await before(hit.role, round, day, !given)) ?? done(make(hit)), had = (text) => ({ saved: false, already_saved: true, summary: text, records: [], ...why, ...(told && { say: "The words with it were not saved. If they add something new, send them as a note, with the firm and the role." }) });
  if (!app) {
    if (["interest", "registered", "submitted", "receipt"].includes(a.stage)) return fresh();
    return only(`Did you apply to ${why.matched.role}? This ${what} is for it, but no application is saved.`, "The role is saved with no application.", [{ say: "Yes, add the application and this step", changes: make(hit) }]);
  }
  // By the time an email invites him to the next talk, one booked for an earlier day is not the same one.
  const gone = (s) => !!a.step && s.stage === "interview" && s.state === "scheduled" && b.day(s) < a.on;
  const steps = stagesOf(b, app.id).filter((s) => s.state !== "canceled" && !gone(s)), same = steps.filter((s) => s.stage === a.stage && ((s.round ?? null) === round || !s.round || !round)), waiting = same.filter((s) => s.state !== "done");
  const date = (d) => shortDate(d, true);
  if (!open && same.length) return had(`Already recorded: ${STAGES[a.stage].say.toLowerCase()} on ${date(same.at(-1).day)}.`);
  if (!live(app)) {
    const end = steps.filter((s) => STAGES[s.stage].end).at(-1);
    if (a.step && end && end.day >= a.on) return had(`Older than what is saved: ${say(end.stage).toLowerCase()} on ${date(end.day)}.`);
    return only(`${why.matched.role} is recorded as ${say(end?.stage).toLowerCase()} on ${end ? date(end.day) : "an unknown date"}. Did this ${what} come later?`, `The records and this ${what} disagree.`, [{ say: `Yes, add the ${what}`, changes: make(hit) }]);
  }
  if (!open && app.sent_day && day < app.sent_day && a.stage !== "registered") return only(`This ${what} is dated ${date(day)}, before you applied to ${why.matched.role} on ${date(app.sent_day)}. Is the date right?`, "The dates disagree.", [{ say: "Yes, add it as dated", changes: make(hit) }]);
  if (!open) return fresh();

  // Steps that can be planned first and completed later change the saved step instead of adding a second one.
  if (state === "canceled") {
    const target = waiting.length ? waiting : round ? [] : steps.filter((s) => s.stage === a.stage && s.state !== "done");
    if (target.length !== 1) throw new Refusal("unknown", `There is no single planned ${what} to cancel for ${why.matched.role}.`);
    return done(mark(target[0], { state: "canceled" }));
  }
  if (state === "done") {
    const past = same.find((s) => s.state === "done" && (given ? s.day === day : !waiting.length));
    if (past) return had(`Already recorded as done on ${date(past.day)}.`);
    const fit = waiting.filter((s) => !given || s.day === day || s.state === "invited");
    if (fit.length === 1) {
      const on = given ?? (fit[0].state === "scheduled" ? fit[0].day : today);
      if (on > today) return only(`The ${what} for ${why.matched.role} is saved for ${date(on)}, which is still ahead. Did it already happen?`, "The saved date has not come yet.", [{ say: "Yes, it happened today", changes: mark(fit[0], { state: "done", day: today, at: null }) }]);
      const tests = a.stage === "assessment" ? b.where("assessment_use", "application", app.id).map((u) => b.get("assessment", u.assessment)).filter((x) => x?.state === "open") : [];
      return done(tests.length === 1 ? [...finish(b, "assessment", tests[0].id, today), ...(told ? [noteOn(app.id, firmAt(app.id))] : [])] : mark(fit[0], { state: "done", ...(on !== fit[0].day && { day: on, at: null }) }));
    }
    if (waiting.length) return only(`Which ${what} for ${why.matched.role} was completed on ${date(day)}?`, `${waiting.length === 1 ? "One is" : `${waiting.length} are`} planned for ${waiting.map((s) => date(s.day)).join(" and ")}.`, [...waiting.map((s) => ({ say: `The one planned for ${date(s.day)}`, changes: mark(s, { state: "done", day, at: null }) })), { say: "Another one", changes: make(hit) }]);
    return fresh();
  }
  // An email read late must not undo what is known since.
  const since = a.step && (same.find((s) => s.day >= a.on && (state === "invited" || s.day === day)) ?? stagesOf(b, app.id).find((s) => s.stage === a.stage && s.state === "canceled" && s.day === day));
  if (since) return had(`Already recorded: ${what} ${say(since.state).toLowerCase()}, ${date(since.day)}.`);
  // A second test for the same application, or a deadline that was not known yet.
  if (exam && !a.step && waiting.length && (a.test || a.due)) {
    const open = b.where("assessment_use", "application", app.id).map((u) => b.get("assessment", u.assessment)).filter((t) => t?.state === "open"), told = a.test && new Set(plain(a.test).split(" ").filter((w) => w.length > 3)), one = told ? open.find((t) => plain(t.name).split(" ").some((w) => told.has(w))) : open.length === 1 ? open[0] : null, set = { ...(a.due && a.due !== one?.due_day && { due_day: a.due }), ...(a.at && a.at !== one?.due_at && { due_at: a.at }) };
    if (one && Object.keys(set).length) return done([{ do: "edit", type: "assessment", id: one.id, version: one.version, set }]);
    if (!one && a.test) return done(testOf(app.id, hit.firm));
  }
  const planned = same.find((s) => s.day === day && (s.state === state || s.state === "done")) ?? (state === "invited" || a.stage !== "interview" ? waiting[0] : null);
  if (planned) return had(`Already recorded: ${what} ${planned.state === "done" ? "done" : say(planned.state).toLowerCase()}, ${date(planned.day)}.`);
  const invited = waiting.filter((s) => s.state === "invited"), booked = waiting.filter((s) => s.state === "scheduled");
  if (state === "scheduled" && a.stage === "interview" && !booked.length && invited.length === 1) return done(mark(invited[0], { state: "scheduled", day, at: step.at ?? null, ...(a.step && a.text && { note: a.text }) }));
  if (state === "scheduled" && a.stage === "interview" && booked.length) return only(`${why.matched.role} already has a ${what} on ${booked.map((s) => date(s.day)).join(" and ")}. What is ${date(day)}?`, "Two dates for the same round.", [...booked.slice(0, 3).map((s) => ({ say: `The new date for ${date(s.day)}`, changes: mark(s, { day, at: step.at ?? null }) })), { say: "One more conversation in that round", changes: make(hit) }]);
  return fresh();
}
