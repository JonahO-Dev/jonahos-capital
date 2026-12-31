// The relationship tools: who to write to, what to know before writing, one conversation in one save,
// and the small things that keep a relationship current. Nothing here contacts anyone.
import { CIRCLES, EVERY, TYPES, plain, say } from "../shared/model.js";
import { Refusal, isDay } from "../shared/rules.js";
import { findPeople, instant, matchFirms, promises, shortDate } from "../shared/views.js";
import { gist, seatsOf } from "../shared/people.js";
import { audience, comingUp, falls, keeping, material, movedTo, pace, paceWords, planFor, rhythm, styles, theChat, week } from "../shared/relations.js";
import { desk, reading } from "./service.js";
import { chosen, some } from "./store.js";

const LIGHT = { light: true }, clip = (s, n = 400) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s ?? null), add = (type, set, as) => ({ do: "add", type, set, ...(as && { as }) }), edit = (type, r, set) => ({ do: "edit", type, id: r.id, version: r.version, set });
const WIDE = ["firm", "person", "tie", "role", "application", "stage", "cycle", "attempt", "reply", "meeting", "meeting_person", "note", "intro", "support", "promise", "task", "question", "keep", "moment", "milestone", "told"];
// Everything a relationship rests on. Long wording stays behind, except what he meant to bring up.
export async function kinRows(db, more = []) {
  const [rows, { note = [] }] = await Promise.all([some(db, [...new Set([...WIDE, ...more])], LIGHT), chosen(db, [["note", "kind = ?", "next"]])]), full = new Map(note.map((n) => [n.id, n]));
  rows.note = rows.note.map((n) => full.get(n.id) ?? n);
  return rows;
}
export async function kin(db, tool, args, { today, zone, caller, as_of, once }) {
  if (tool === "keep_in_touch") return { ...as_of, ...(await once("keep_in_touch", null, (b) => overview(b, today))) };
  if (tool === "outreach") return reading(db, zone, await personRows(db, args.name), (b) => outreachFor(b, args, today, as_of));
  if (tool === "chat") return reading(db, zone, await some(db, ["firm", "person", "cycle", "question", "attempt", "reply", "meeting", "meeting_person", "note", "intro", "promise", "moment"], LIGHT), (b) => talk(db, b, args, caller, today, zone));
  if (tool === "relationship") return reading(db, zone, await some(db, ["firm", "person", "contact", "job", "question", "keep", "moment", "milestone", "told", "promise", "intro", "application", "role", "meeting", "meeting_person", "style"], LIGHT), (b) => small(db, b, args, caller, today));
  return null;
}

// Reading ----------------------------------------------------------------------------
const card = (b, x, today) => ({ who: x.p.name, record: x.id, firm: b.get("firm", x.p.firm)?.name ?? null, relationship: say(x.p.strength), why_now: x.why.map((w) => w.say), could_say: x.say.slice(0, 3).map((s) => clip(`${s.from}: ${s.text}`, 300)), last_contact: x.last, timing: x.pace.say });
function overview(b, today) {
  const w = week(b, today), rows = keeping(b, today), news = b.all("milestone").filter((m) => m.state === "open");
  return {
    write_now: [...w.owed, ...w.loop, ...w.moment, ...w.due].slice(0, 12).map((x) => card(b, x, today)), more: Math.max(0, w.count - 12) || null,
    due_with_nothing_to_say: w.bare.slice(0, 8).map((x) => `${x.p.name}, ${b.get("firm", x.p.firm)?.name ?? "no firm saved"}, last in touch ${x.last}`),
    hold_off: w.held.slice(0, 8).map((x) => ({ who: x.p.name, why: x.pace.say })),
    waiting_on_others: promises(b, today).theirs.map((x) => ({ who: x.name, what: x.what, look_again: x.follow, record: x.id })),
    coming_up: comingUp(b, today, 45).slice(0, 12).map((x) => ({ day: x.day, about: b.get("person", x.person)?.name ?? b.get("firm", x.firm)?.name ?? null, what: x.what })),
    his_news: news.map((m) => { const all = audience(b, m, today), left = all.filter((x) => !x.told && !x.paused); return { news: m.name, record: m.id, day: m.day, told: all.filter((x) => x.told?.state === "told").length, still_to_tell: left.slice(0, 10).map((x) => `${x.p.name} (${x.how})`), more: Math.max(0, left.length - 10) || null }; }),
    close_people: rows.length, due: rows.filter((x) => x.state === "due").length,
    say: "These are suggestions from his own records. Draft only when he asks, with crm_outreach, and never send anything.",
  };
}
async function personRows(db, name) {
  const rows = await kinRows(db), found = /^C\d{4,}$/.test(name ?? "") ? rows.person.filter((p) => p.id === name) : findPeople(rows.person, String(name ?? ""));
  if (found.length !== 1) return { ...rows, contact: [], style: [] };
  const id = found[0].id, full = await chosen(db, [["person", "id = ?", id], ["note", "person = ?", id], ["note", "meeting IN (SELECT meeting FROM meeting_people WHERE person = ?)", id], ["contact", "person = ?", id], ["attempt", "person = ?", id], ["moment", "person = ?", id], ["moment", "firm = ?", found[0].firm], ["fact", "firm = ? AND kind IN ('news', 'deal')", found[0].firm]]);
  const put = (type) => { const have = new Map((full[type] ?? []).map((r) => [r.id, r])); rows[type] = [...have.values(), ...rows[type].filter((r) => !have.has(r.id))]; };
  for (const t of ["person", "note", "attempt", "moment"]) put(t);
  return { ...rows, contact: full.contact ?? [], fact: full.fact ?? [], style: (await some(db, ["style"])).style };
}
function outreachFor(b, args, today, as_of) {
  const found = /^C\d{4,}$/.test(args.name) ? b.all("person").filter((p) => p.id === args.name) : findPeople(b.all("person"), args.name);
  if (found.length !== 1) return { ...as_of, found: found.length, say: found.length ? "More than one person matches. Ask the owner which one." : "Nobody by that name is in the CRM.", people: found.slice(0, 8).map((p) => ({ record: p.id, name: p.name, firm: b.get("firm", p.firm)?.name ?? null })) };
  const p = found[0], id = p.id, w = week(b, today), here = [...w.owed, ...w.loop, ...w.moment, ...w.due, ...w.bare, ...w.held].find((x) => x.id === id), ok = pace(b, id, today), last = seatsOf(b, id).filter((m) => m.state === "done" && m.purpose !== "event").at(-1), notes = b.where("note", "person", id), r = rhythm(b, p), rules = styles(b);
  return {
    ...as_of, found: 1, record: id, name: p.name, title: p.title, group: p.team, firm: b.get("firm", p.firm)?.name ?? null, office: p.office, relationship: say(p.strength), what_they_are: say(planFor(b, id)?.circle, "keep") || null, how_you_met: say(p.origin), in_common: [p.connection, ...b.where("tie", "person", id).map((t) => t.name)].filter(Boolean),
    good_moment: ok.ok, timing: ok.say, how_often: paceWords(r), why_now: here?.why.map((x) => x.say) ?? [], could_say: (here?.say ?? material(b, id, today)).map((x) => `${x.from}: ${x.text}`),
    last_talk: last && { day: last.day, about: clip(gist(b, last, id)?.body ?? "Nothing was written down about it.", 1200) }, advice_they_gave: notes.filter((n) => n.kind === "advice").map((n) => clip(n.body, 500)), personal: notes.filter((n) => n.kind === "personal").map((n) => clip(n.body, 300)), remember: p.remember,
    their_news: b.all("moment").filter((m) => m.person === id || (m.firm && m.firm === p.firm)).map((m) => ({ what: m.what, day: falls(m, today), link: m.url, sure: m.certainty === "confirmed" || m.certainty === "reported" })), firm_news: b.all("fact").map((f) => ({ what: f.body, day: f.day, link: f.url, checked: f.checked_day })),
    addresses: b.where("contact", "person", id).filter((c) => c.status !== "old").map((c) => ({ kind: c.kind, value: c.value, status: c.status })),
    earlier_messages: [...b.where("attempt", "person", id)].sort((x, y) => y.day.localeCompare(x.day)).slice(0, 6).map((a) => ({ day: a.day, channel: say(a.channel), subject: a.subject, kind: say(a.step, "attempt") })),
    writing_rules: rules.map((x) => `${x.name}: ${x.rule}${x.how ? ` ${x.how}` : ""}`),
    say: `${ok.ok ? "" : "The owner’s rules say not to write now. Tell the owner so before drafting. "}Write a draft for the owner to read. Follow every writing rule. Use only facts from here or from him, and ask when one is missing. Never send it, and never say it was sent. After he sends it, save it with crm_log, event sent.`,
  };
}

// Saving ----------------------------------------------------------------------------
// Someone new. A firm that is not saved yet comes with them. A name close to one that is saved does not.
const MET = { cold_email: "email", named_email: "email", introduction: "introduction", linkedin: "linkedin", in_person: "in_person", event: "event", mentor: "existing", existing: "existing", peer: "existing" }, ROUTE = { cold: "cold_email", named: "named_email", introduction: "introduction", event: "event", existing: "existing" };
export function newcomer(b, a) {
  const words = plain(a.person).split(" ");
  if (words.length < 2) throw new Refusal("value", "Give the full name of someone new.");
  // Matt and Matthew with one last name are probably one person. Only the owner can say that they are not.
  const others = new Set(Array.isArray(a.different_from) ? a.different_from : [a.different_from]), like = b.all("person").filter((p) => { const have = plain(p.name).split(" "); return !others.has(p.id) && have.length > 1 && words.at(-1) === have.at(-1) && (words[0].startsWith(have[0].slice(0, 3)) || have[0].startsWith(words[0].slice(0, 3))); });
  if (like.length) throw new Refusal("unknown", `${like.map((p) => `${p.name}, ${b.get("firm", p.firm)?.name ?? "no firm saved"} (${p.id})`).slice(0, 4).join(" or ")} ${like.length === 1 ? "is" : "are"} already saved. Ask the owner whether that is who he means. If so, use the saved name. If not, send this again with different_from and that record number.`);
  const near = a.firm ? matchFirms(b.all("firm"), a.firm) : [], sure = near.filter((x) => x.how === "sure");
  if (a.firm && sure.length !== 1 && near.length) throw new Refusal("unknown", `Which firm is that? Saved names close to ${a.firm}: ${near.slice(0, 4).map((x) => x.firm.name).join(", ")}. Send it again with the saved name.`);
  const origin = a.how_met ?? ROUTE[a.route] ?? "unclear", firm = !a.firm ? null : sure[0]?.firm.id ?? "@firm";
  return { firm, came_from: MET[origin] ?? "unclear", changes: [...(firm === "@firm" ? [add("firm", { name: a.firm }, "firm")] : []), add("person", { name: a.person, firm, title: clip(a.title, 160), team: clip(a.group, 160), office: clip(a.office, 80), origin, strength: "prospect", contact: "open", connection: clip(a.in_common, 300), source: clip(a.source, 400) }, "person")] };
}
const hash = async (x) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(x)))), (n) => n.toString(16).padStart(2, "0")).join("");
const list = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter(Boolean);
// The one person he means, or why not.
function whom(b, name, firm) {
  if (/^C\d{4,}$/.test(name ?? "")) return { person: b.get("person", name) };
  const people = findPeople(b.all("person"), String(name ?? "")), at = firm ? new Set(matchFirms(b.all("firm"), firm).map((x) => x.firm.id)) : null, whole = people.filter((p) => plain(name).split(" ").every((w) => plain(p.name).split(" ").includes(w)) && (!at || !at.size || at.has(p.firm)));
  return whole.length === 1 ? { person: whole[0] } : { people };
}
const who1 = (b, name, firm) => { const got = whom(b, name, firm); if (got.person) return got.person; throw new Refusal("unknown", got.people?.length ? `Which one? ${got.people.slice(0, 6).map((p) => `${p.name}, ${b.get("firm", p.firm)?.name ?? "no firm saved"} (${p.id})`).join("; ")}. Ask the owner, then use the record number.` : `${name} is not in the CRM. Save the chat with crm_chat, or the note with crm_log, to add them.`); };
const day1 = (d, what, today, past) => { if (d && !isDay(d)) throw new Refusal("value", `${what}: use a date as YYYY-MM-DD.`); if (d && past && d > today) throw new Refusal("value", `${what}: that date is still ahead.`); return d ?? null; };

// A whole conversation in one save: the chat, what was said, what was promised, and who came up.
async function talk(db, b, a, who, today, zone) {
  if (!a.person) throw new Refusal("value", "Name the person.");
  const day = day1(a.day, "Date", today) ?? today, state = a.state === "canceled" ? "canceled" : a.state === "scheduled" || day > today ? "scheduled" : "done", at = a.time ? instant(day, a.time, zone) : null;
  if (a.time && !at) throw new Refusal("value", "Give the time with its zone, such as 3:00 PM ET.");
  const said = [["about", 6000], ["advice", 2000], ["remember", 1000], ["asked", 600], ["bring_up", 600]].some(([k]) => list(a[k]).length), from = clip(a.source, 400), number = await hash(["chat", a.person, a.firm, day, state, a.about, a.advice, a.remember, a.asked, a.bring_up, a.i_promised, a.they_promised, a.introductions, a.next_step, a.their_news, a.place, a.time].map((x) => x ?? null));
  if (state !== "done" && (list(a.advice).length || list(a.i_promised).length || list(a.they_promised).length)) throw new Refusal("value", "That chat has not taken place yet, so nothing was said in it.");
  const { send, ask } = desk(db, b, { who, today, request: "chat-" + number, number, reason: a.source ? `Source: ${clip(a.source, 200)}` : null, source: a.source, text: clip(a.about, 1500) });
  const make = (p, fresh) => {
    const id = fresh ? "@person" : p.id, firm = fresh ? fresh.firm : p.firm, chat = fresh ? { ref: "@chat", changes: [add("meeting", { name: a.person, purpose: a.purpose ?? "networking", came_from: fresh.came_from, day, at, state, place: clip(a.place, 160), ...(a.thanked !== undefined && { thanked: a.thanked }), source: from }, "chat"), add("meeting_person", { meeting: "@chat", person: "@person" })] } : theChat(b, id, { day, at, state, today, source: from, place: clip(a.place, 160), purpose: a.purpose, thanked: a.thanked });
    const note = (kind, body, max) => add("note", { kind, body: clip(body, max), day, person: id, firm, meeting: chat.ref, source: from }), out = [...(fresh?.changes ?? []), ...chat.changes];
    if (a.about) out.push(note(state === "done" ? "conversation" : "next", a.about, 6000));
    for (const x of list(a.advice)) out.push(note("advice", x, 2000));
    for (const x of list(a.remember)) out.push(note("personal", x, 1000));
    for (const x of list(a.asked)) out.push(note("asked", x, 600));
    for (const x of list(a.bring_up)) out.push(note("next", x, 600));
    for (const [who_, l] of [["me", a.i_promised], ["them", a.they_promised]]) for (const x of list(l)) out.push(add("promise", { person: id, who: who_, what: clip(x.what, 300), day, follow_day: day1(x.by, "Promise", today), state: "open", source: from }));
    for (const r of list(a.settled)) { const x = b.get("promise", r); if (!x || x.state !== "open") throw new Refusal("unknown", `${r} is not an open promise.`); out.push(edit("promise", x, { state: "kept" })); }
    for (const x of list(a.introductions)) { const other = x.name ? whom(b, x.name, x.firm).person : null; out.push(add("intro", { giver: id, other: other?.id ?? null, other_name: other ? null : clip([x.name, x.firm].filter(Boolean).join(", "), 120), state: x.state ?? "offered", day, ...(x.state === "made" && { made_day: day }), note: clip(x.note, 600), source: from })); }
    for (const x of list(a.their_news)) out.push(add("moment", { person: id, kind: x.kind ?? "personal", what: clip(x.what, 300), day: day1(x.day, "News", today) ?? day, url: x.link ?? null, certainty: "reported", source: from }));
    if (a.next_step || a.next_day) { const set = { ...(a.next_step && { next: clip(a.next_step, 300) }), ...(a.next_day && { next_day: day1(a.next_day, "Next step", today) }) }; if (fresh) Object.assign(out.find((c) => c.type === "person").set, set); else out.push(edit("person", p, set)); }
    return out;
  };
  const got = whom(b, a.person, a.firm), n = (x, one, many) => { const c = list(x).length; return c && `${c} ${c === 1 ? one : many}`; };
  const saved = (r) => ({ ...r, ...(!said && state === "done" && r.saved && { say: "Nothing was written down about it. Ask him what they talked about." }) });
  // The history says what a long list of small records belongs to.
  const gist = (name) => { const parts = [n(a.advice, "piece of advice", "pieces of advice"), n([...list(a.i_promised), ...list(a.they_promised)], "promise", "promises"), n(a.introductions, "introduction", "introductions"), n(a.their_news, "piece of news", "pieces of news")].filter(Boolean); return `${state === "done" ? "Chat" : say(state) + " chat"} with ${name}, ${shortDate(day)}${parts.length ? `: ${parts.join(", ")}` : ""}`; };
  if (got.person) return saved(await send(make(got.person), {}, undefined, gist(got.person.name)));
  if (got.people?.length && !a.is_new) return ask({ kind: "same_person", about: `chat|${plain(a.person)}|${plain(a.firm)}|${number.slice(0, 20)}`, prompt: `Which ${a.person} did you talk with on ${shortDate(day)}?`, known: got.people.length > 1 ? `${got.people.length} people match that name.` : `${got.people[0].name} is saved at ${b.get("firm", got.people[0].firm)?.name ?? "no firm"}.`, choices: got.people.slice(0, 7).map((p) => ({ say: `${p.name}, ${b.get("firm", p.firm)?.name ?? "no firm saved"}`, changes: make(p) })) });
  if (!a.is_new) throw new Refusal("unknown", `${a.person} is not in the CRM. If this is someone new, send it again with is_new, the firm and how they met. Check the spelling first.`);
  return saved({ ...(await send(make(null, newcomer(b, a)), {}, undefined, `${gist(a.person)}. New in the CRM`)), new_person: a.person });
}

// One small thing about a relationship.
async function small(db, b, a, who, today) {
  const kind = String(a.kind ?? ""), from = clip(a.source, 400), number = await hash([kind, a.person, a.firm, a.what, a.day, a.every, a.until, a.circle, a.record, a.done, a.to, a.state, a.title, today].map((x) => x ?? null)), { send } = desk(db, b, { who, today, request: "kin-" + number, number, reason: a.source ? `Source: ${clip(a.source, 200)}` : null, source: a.source });
  const need = (...keys) => { for (const k of keys) if (a[k] === undefined || a[k] === null || a[k] === "") throw new Refusal("value", `${kind} needs ${k}.`); };
  if (kind === "pace") {
    need("person");
    const p = who1(b, a.person, a.firm), old = planFor(b, p.id), set = { ...(a.every && { every: a.every }), ...(a.circle && { circle: a.circle }), ...(a.until && { not_before: day1(a.until, "Until", today) }), ...(a.why && { [a.until ? "wait" : "why"]: clip(a.why, a.until ? 200 : 400) }) };
    if (!Object.keys(set).length) throw new Refusal("value", "Say how often, until when to wait, or what they are to him.");
    if (a.every && !Object.hasOwn(EVERY, a.every)) throw new Refusal("value", `every is one of ${Object.keys(EVERY).join(", ")}.`);
    if (a.circle && !CIRCLES.includes(a.circle)) throw new Refusal("value", `circle is one of ${CIRCLES.join(", ")}.`);
    return send([old ? edit("keep", old, set) : add("keep", { person: p.id, ...set, source: from })]);
  }
  if (kind === "moved") {
    need("person", "to");
    const p = who1(b, a.person, a.firm), near = matchFirms(b.all("firm"), a.to), sure = near.filter((x) => x.how === "sure"), day = day1(a.day, "Date", today) ?? today;
    if (sure.length !== 1 && near.length) throw new Refusal("unknown", `Which firm is that? ${near.slice(0, 4).map((x) => x.firm.name).join(", ")}. Send it again with the saved name.`);
    return send([...(sure.length ? [] : [add("firm", { name: clip(a.to, 120) }, "firm")]), ...movedTo(b, p, { firm: sure[0]?.firm.id ?? "@firm", title: clip(a.title, 160), day, source: from, name: a.to, link: a.link })], { say: "The old work address is marked as old. Ask for the new one before the next message." });
  }
  if (kind === "their_news") {
    need("what");
    const p = a.person ? who1(b, a.person, a.firm) : null, firm = !p && a.firm ? matchFirms(b.all("firm"), a.firm).filter((x) => x.how === "sure") : [];
    if (!p && firm.length !== 1) throw new Refusal("unknown", "Name one saved person or firm.");
    return send([add("moment", { person: p?.id ?? null, firm: p ? null : firm[0].firm.id, kind: TYPES.moment.fields.kind.values.includes(a.news_kind) ? a.news_kind : p ? "personal" : "firm", what: clip(a.what, 300), day: day1(a.day, "Date", today) ?? today, yearly: a.yearly ?? null, url: a.link ?? null, certainty: a.link || a.sure ? "confirmed" : "reported", source: from })]);
  }
  if (kind === "mentioned") { need("record"); const m = b.get("moment", a.record); if (!m) throw new Refusal("unknown", "That is not saved news about someone."); return send([edit("moment", m, { spent: true })]); }
  if (kind === "his_news") {
    need("what");
    const app = a.record ? b.get("application", a.record) : null;
    return send([add("milestone", { name: clip(a.what, 160), day: day1(a.day, "Date", today) ?? today, line: clip(a.words, 800), application: app?.id ?? null, state: "open", source: from })], { say: "crm_keep_in_touch now lists who helped and has not heard. He tells them himself." });
  }
  if (kind === "told") {
    need("person", "record");
    const m = b.get("milestone", a.record), p = who1(b, a.person, a.firm), old = m && b.where("told", "milestone", m.id).find((t) => t.person === p.id), set = { state: a.state === "skip" ? "skip" : "told", day: day1(a.day, "Date", today, true) ?? today };
    if (!m) throw new Refusal("unknown", "That is not saved as his news. crm_keep_in_touch lists it with its record number.");
    return send([old ? edit("told", old, set) : add("told", { milestone: m.id, person: p.id, ...set })]);
  }
  if (kind === "promise") {
    if (a.record) { const x = b.get("promise", a.record); if (!x || x.state !== "open") throw new Refusal("unknown", "That is not an open promise."); return send([edit("promise", x, { state: a.state === "dropped" ? "dropped" : "kept" })]); }
    need("person", "what", "whose");
    const p = who1(b, a.person, a.firm);
    return send([add("promise", { person: p.id, who: a.whose === "his" ? "me" : "them", what: clip(a.what, 300), day: today, follow_day: day1(a.day, "Date", today), state: "open", source: from })]);
  }
  if (kind === "introduction") {
    need("person");
    const p = who1(b, a.person, a.firm), other = a.to ? whom(b, a.to).person : null, state = TYPES.intro.fields.state.values.includes(a.state) ? a.state : "offered", day = day1(a.day, "Date", today, true) ?? today, old = b.where("intro", "giver", p.id).find((i) => ["asked", "offered", "named"].includes(i.state) && (a.record ? i.id === a.record : other ? i.other === other.id : a.to && plain(i.other_name).includes(plain(a.to))));
    if (!old && !a.to) throw new Refusal("value", "introduction needs to, the person they introduce him to.");
    const set = { state, ...(state === "made" && { made_day: day }), ...(other && { other: other.id, other_name: null }) };
    return send([old ? edit("intro", old, set) : add("intro", { giver: p.id, other: other?.id ?? null, other_name: other ? null : clip(a.to, 120), day, ...set, note: clip(a.what, 600), source: from })]);
  }
  if (kind === "address") {
    need("person", "what");
    const p = who1(b, a.person, a.firm), value = String(a.what).trim(), type = /@/.test(value) && !/linkedin/i.test(value) ? "email" : /linkedin/i.test(value) ? "linkedin" : /^\+?[\d\s().-]{7,}$/.test(value) ? "phone" : "other", old = b.where("contact", "person", p.id).find((c) => plain(c.value) === plain(value));
    return send([old ? edit("contact", old, { status: a.state === "works" ? "works" : a.state === "old" ? "old" : old.status }) : add("contact", { person: p.id, kind: type, value, status: a.state === "works" ? "works" : "unverified" })]);
  }
  if (kind === "writing_rule") {
    need("what");
    const old = a.record ? b.get("style", a.record) : b.all("style").find((x) => plain(x.name) === plain(a.title));
    if (!old) need("title");
    return send([old ? edit("style", old, { rule: clip(a.what, 1000), ...(a.words && { how: clip(a.words, 1500) }), ...(a.state === "off" && { off: true }) }) : add("style", { name: clip(a.title, 120), rule: clip(a.what, 1000), how: clip(a.words, 1500), place: Math.min(200, b.all("style").length + 1), source: from })]);
  }
  throw new Refusal("value", "Unknown kind.");
}
