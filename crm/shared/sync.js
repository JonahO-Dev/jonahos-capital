// The rules for the Google Sheet. One row is one record, found by its ID wherever he sorts or
// moves it. For every cell he changed, three texts are compared: what the Sheet showed after the
// last sync, what he typed, and what the CRM says now. This file never touches the Sheet itself.
import { STAGES, STATUSES, TYPES, plain, say, squash } from "./model.js";
import { applicationFor, clockWords, findFirms, instant, mainCycle, roleName, shortDate, stagesOf, wasSent } from "./views.js";
import { nextDate } from "./network.js";
import { chatOn, keeping, planFor } from "./relations.js";
import { pending } from "./pending.js";
import { isDay } from "./rules.js";

const text = (v) => (v === null || v === undefined ? "" : String(v).replace(/\r\n?/g, "\n").trim());
const col = (h, f, more) => ({ h, f, ...more }), app = (h, a) => ({ h, a }), own = (h, c) => ({ h, c }), detail = (h, kind) => ({ h, detail: kind }), plan = (h, k) => ({ h, k }), clock = (h, at, on) => ({ h, clock: at, on });
const count = (n) => (n ? String(n) : ""), met = (b, p) => b.where("meeting_person", "person", p.id).filter((w) => b.get("meeting", w.meeting)?.state === "done").length;
const firmOf = (b, r) => b.get("firm", b.get("person", r.person)?.firm)?.name ?? "", warm = (b, f) => b.where("person", "firm", f).filter((p) => ["warm", "strong"].includes(p.strength)).length;
const usedFor = (b, t) => b.where("assessment_use", "assessment", t.id).map((u) => b.get("role", b.get("application", u.application)?.role)).filter(Boolean);
// When someone is next due. The day is all it says, so a row does not change by itself overnight.
const nextTime = (b, p, day) => b.once("next" + day, () => new Map(keeping(b, day).map((x) => [x.id, ["news", "alone"].includes(x.state) ? "" : x.next]))).get(p.id);
const STEPS = ["submitted", "receipt", "assessment", "interview", "rejected", "withdrawn", "expired"];

// "f" is a field he may edit, "a" a field on the role's application, "k" one on the plan for keeping in
// touch, "detail" an email or profile, "clock" a time that belongs to a date, "step" adds one dated step
// and then empties itself, and "c" is worked out here and locked.
export const TABS = {
  People: { type: "person", start: { origin: "unclear", strength: "prospect", contact: "open" }, cols: [col("Name", "name"), col("Firm", "firm"), col("Title", "title"), col("Group", "team"), col("Office", "office"), col("Seniority", "seniority"), col("Relationship", "strength"), col("Outreach", "contact"), plan("What they are to you", "circle"), plan("How often", "every"), plan("Not before", "not_before"), col("Priority", "priority"), col("How you met", "origin"), col("How you met, in detail", "origin_note"), col("What you share", "connection"), detail("Email", "email"), detail("LinkedIn", "linkedin"), col("Worth remembering", "remember"), col("Next step", "next"), col("Next step by", "next_day"), col("Notes", "notes"), own("Last contact", (b, p) => p.last_day), own("Next contact", nextTime), own("Chats", (b, p) => count(met(b, p)))] },
  Applications: { type: "role", start: { kind: "job", eligible: "unclear" }, cols: [col("Firm", "firm"), col("Role", "name"), col("Kind", "kind"), col("Cycle", "cycle"), col("Division", "division"), col("Group", "team"), col("Office", "office"), col("Requisition", "requisition"), own("Status", (b, r, d, a) => (a ? STATUSES[a.status] : "Not applied")), own("Submitted", (b, r, d, a) => a?.sent_day), own("Latest step", (b, r, d, a) => { const s = a && stagesOf(b, a.id).filter((x) => x.state !== "canceled").at(-1); return s ? `${s.round ? say(s.round) : STAGES[s.stage].say}, ${s.day}` : ""; }), own("Next date", (b, r, d) => { const n = nextDate(b, r, d); return n ? `${n.what} ${n.day}${n.sure ? "" : ", estimate"}` : ""; }), { h: "Add a step", step: "stage" }, { h: "Step date", step: "day" }, { h: "Step time", step: "at" }, { h: "Round", step: "round" }, app("Next step", "next"), app("Next step by", "next_day"), col("Eligible", "eligible"), col("Eligibility note", "why"), col("Link", "url"), col("Preparation", "plan"), col("Notes", "notes"), col("Last checked", "seen_day")] },
  Dates: { type: "role_date", start: {}, cols: [col("Role", "role"), col("Kind", "kind"), col("Date", "day"), col("Certainty", "certainty"), col("Note", "note"), own("Status", (b, x) => { const a = applicationFor(b, x.role); return a ? STATUSES[a.status] : "Not applied"; })] },
  Firms: { type: "firm", start: {}, cols: [col("Name", "name"), col("Kind", "kind"), col("Tier", "tier"), col("Part of", "parent"), col("Applications allowed", "cap"), col("Why it is on the list", "why"), col("Offices to focus on", "offices"), col("Groups that fit", "groups"), col("People to know", "target"), col("Other names", "aliases"), col("Notes", "notes"), own("People you know", (b, f) => count(b.where("person", "firm", f.id).filter((p) => p.strength !== "prospect" && p.strength !== "contacted").length)), own("Warm contacts", (b, f) => count(warm(b, f.id))), own("Applications sent", (b, f) => count(b.where("role", "firm", f.id).filter((r) => r.kind === "job" && wasSent(applicationFor(b, r.id))).length))] },
  Outreach: { type: "attempt", start: { delivery: "sent", channel: "email" }, cols: [col("Person", "person"), own("Firm", firmOf), col("Date", "day"), col("Channel", "channel"), col("Attempt", "step"), col("Route", "route"), col("Connection used", "hook"), col("Subject", "subject"), col("Delivery", "delivery"), col("Cycle", "cycle"), col("Note", "note"), own("Reply", (b, a) => { const r = b.where("reply", "attempt", a.id)[0]; return r ? `${say(r.kind)}, ${r.day}` : ""; })] },
  Chats: { type: "meeting", start: { purpose: "networking", came_from: "unclear" }, cols: [{ h: "With", people: true }, col("Date", "day"), clock("Time", "at", "day"), col("Where it stands", "state"), col("Purpose", "purpose"), col("What led to it", "came_from"), col("Title", "name"), col("Minutes", "minutes"), col("Where", "place"), col("Thank-you sent", "thanked"), own("Notes", (b, m) => b.where("note", "meeting", m.id).map((n) => n.body).join("\n\n").slice(0, 1500))] },
  Notes: { type: "note", start: { kind: "general" }, cols: [col("Date", "day"), col("Person", "person"), col("Firm", "firm"), col("Kind", "kind"), col("Note", "body")] },
  Tasks: { type: "task", start: { kind: "reminder", state: "open", level: "normal" }, cols: [col("Task", "name"), col("Due", "due_day"), clock("Time due", "due_at", "due_day"), col("Person", "person"), col("Role", "role"), col("Priority", "level"), col("State", "state"), col("Kind", "kind"), col("Detail", "detail")] },
  Tests: { type: "assessment", start: { state: "open" }, cols: [col("Test", "name"), { h: "For", uses: true }, own("Firm", (b, t) => [...new Set(usedFor(b, t).map((r) => b.get("firm", r.firm)?.name))].join("; ")), col("Due", "due_day"), clock("Time due", "due_at", "due_day"), col("State", "state"), col("Completed", "done_day"), col("Can be reused", "reuse"), col("Result good until", "good_until"), col("Provider", "provider"), col("Note", "note")] },
  Promises: { type: "promise", start: { state: "open" }, cols: [col("Person", "person"), own("Firm", firmOf), col("Whose promise", "who"), col("What", "what"), col("Made", "day"), col("Follow up", "follow_day"), col("State", "state")] },
  Introductions: { type: "intro", start: { state: "offered" }, cols: [col("Who offered", "giver"), col("Introduced to", "other"), col("Name, if not a contact yet", "other_name"), col("Where it stands", "state"), col("Date", "day"), col("Made", "made_day"), col("Note", "note")] },
  "Their news": { type: "moment", start: { certainty: "reported" }, cols: [col("Person", "person"), col("Firm", "firm"), col("Kind", "kind"), col("What", "what"), col("Date", "day"), col("Every year", "yearly"), col("Link", "url"), col("Certainty", "certainty"), col("Mentioned", "spent")] },
  "Writing rules": { type: "style", start: {}, cols: [col("Rule", "name"), col("Order", "place"), col("What to do", "rule"), col("How to apply it", "how"), col("Not in use", "off")] },
};
const TAB = Object.fromEntries(Object.entries(TABS).map(([name, t]) => [t.type, name]));
const field = (tab, c) => (c.f || c.clock ? TYPES[tab.type].fields[c.f ?? c.clock] : c.a ? TYPES.application.fields[c.a] : c.k ? TYPES.keep.fields[c.k] : c.step ? TYPES.stage.fields[c.step] : null);
// The kind of record a choice belongs to, because one word can mean two things.
const kind = (tab, c) => (c.k ? "keep" : tab.type);

// What the Sheet needs to draw itself: headings, choices, dates and which columns are locked.
export const layout = (b) => Object.entries(TABS).map(([name, t]) => ({ name, code: TYPES[t.type].code, columns: t.cols.map((c) => { const f = field(t, c); return { name: c.h, locked: !!c.c, as: f?.as === "date" ? "date" : f?.as === "num" ? "number" : f?.as === "long" ? "long" : "text", choices: c.step === "stage" ? STEPS.map((s) => say(s)) : f?.as === "pick" ? f.values.map((v) => say(v, kind(t, c))) : f?.as === "yes" ? ["Yes", "No"] : f?.to === "cycle" ? b.all("cycle").map((x) => x.name) : null, list: { firm: "Firms", person: "People" }[f?.to] ?? null }; }) }));

const person = (b, id) => { const p = b.get("person", id); return !p ? "" : b.where("person", "name", p.name).length > 1 ? `${p.name} (${p.id})` : p.name; };
const role = (b, id) => { const r = b.get("role", id); return r ? `${roleName(b, r)}${r.office ? `, ${r.office}` : ""} (${r.id})` : ""; };
const NAMED = { firm: (b, id) => b.get("firm", id)?.name ?? "", cycle: (b, id) => b.get("cycle", id)?.name ?? "", person, role };
const contactOf = (b, id, kind) => b.where("contact", "person", id).filter((c) => c.kind === kind && !["old", "bounced"].includes(c.status))[0] ?? b.where("contact", "person", id).find((c) => c.kind === kind) ?? null;
const seated = (b, m) => b.where("meeting_person", "meeting", m.id).map((w) => person(b, w.person)).join("; ");

// One record as the row the Sheet shows.
export function cells(b, name, r, today) {
  const t = TABS[name], a = t.type === "role" ? applicationFor(b, r.id) : null, k = t.type === "person" ? planFor(b, r.id) : null, out = {};
  for (const c of t.cols) {
    const f = field(t, c), v = c.f ? r[c.f] : c.a ? a?.[c.a] : c.k ? k?.[c.k] : null;
    out[c.h] = text(c.c ? c.c(b, r, today, a) : c.clock ? r[c.clock] && clockWords(r[c.clock], b.zone) : c.people ? seated(b, r) : c.uses ? usedFor(b, r).map((x) => role(b, x.id)).join("; ") : c.detail ? contactOf(b, r.id, c.detail)?.value : c.step ? "" : v === null || v === undefined ? "" : f.as === "link" ? NAMED[f.to](b, v) : f.as === "pick" ? say(v, kind(t, c)) : f.as === "yes" ? (v ? "Yes" : "No") : v);
  }
  return out;
}

const MONTH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
// 2027-01-06, 1/6/2027 and Jan 6, 2027 all mean the same day. A date with no year does not say enough.
export function readDay(s) {
  const pad = (n) => String(n).padStart(2, "0"), a = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), w = s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/i), at = w ? MONTH.indexOf(w[1].toLowerCase()) : -1;
  const day = a ? `${a[3]}-${pad(a[1])}-${pad(a[2])}` : at >= 0 ? `${w[3]}-${pad(at + 1)}-${pad(w[2])}` : s.slice(0, 10);
  return isDay(day) && (a || at >= 0 || s.length === 10) ? day : null;
}
const FAIL = (say) => { throw Object.assign(new Error(say), { cell: true }); };
const find = {
  firm(b, s) { const known = b.all("firm").filter((f) => [f.name, ...(f.aliases ?? "").split(",")].some((n) => squash(n) === squash(s))); if (known.length === 1) return known[0].id; const near = findFirms(b.all("firm"), s).slice(0, 3).map((f) => f.name); return FAIL(`No firm is called ${s}.${near.length ? ` Did you mean ${near.join(" or ")}?` : " Add it on the Firms tab first."}`); },
  cycle(b, s) { return b.all("cycle").find((c) => plain(c.name) === plain(s))?.id ?? FAIL(`No cycle is called ${s}.`); },
  person(b, s) { const id = s.match(/\b(C\d{4,})\b/)?.[1], hits = id ? b.all("person").filter((p) => p.id === id) : b.all("person").filter((p) => plain(p.name) === plain(s)); return hits.length === 1 ? hits[0].id : FAIL(hits.length ? `${hits.length} people are called ${s}. Add the ID, such as ${s} (${hits[0].id}).` : `Nobody called ${s} is saved. Add them on the People tab first.`); },
  role(b, s) { const id = s.match(/\b(R\d{4,})\b/)?.[1], hits = id ? b.all("role").filter((r) => r.id === id) : b.all("role").filter((r) => plain(roleName(b, r)) === plain(s)); return hits.length === 1 ? hits[0].id : FAIL(`Use the role's ID from the Applications tab, such as R0001.`); },
};
export function read(b, t, c, raw) {
  const s = text(raw), f = field(t, c);
  if (!s) return null;
  if (f.as === "link") return find[f.to](b, s);
  if (f.as === "pick") { const list = c.step === "stage" ? STEPS : f.values; return list.find((v) => v === s || plain(say(v, kind(t, c))) === plain(s) || plain(say(v)) === plain(s)) ?? FAIL(`${c.h}: choose one of ${list.map((v) => say(v, kind(t, c))).join(", ")}.`); }
  if (f.as === "date") return readDay(s) ?? FAIL(`${c.h}: use a full date, such as 2027-01-15.`);
  if (f.as === "num") return /^\d+(\.0+)?$/.test(s) ? Math.round(Number(s)) : FAIL(`${c.h}: use a whole number.`);
  if (f.as === "yes") return /^(yes|true|1|x)$/i.test(s) ? 1 : 0;
  return s;
}
// A time needs its day. Without a zone it is his own clock.
const moment = (b, c, day, words) => { if (!words) return null; if (!day) FAIL(`${c.h}: fill in the date as well.`); return instant(day, words, b.zone) ?? FAIL(`${c.h}: write the time like 5:00 PM ET.`); };
const edit = (type, r, set) => ({ do: "edit", type, id: r.id, version: r.version, set }), add = (type, set, more) => ({ do: "add", type, set, ...more });
const quote = (s) => (s ? `"${s.length > 120 ? s.slice(0, 119) + "…" : s}"` : "nothing");
const steps = (b, t, given, appId, today) => {
  if (!given.stage && !given.day && !given.round && !given.at) return [];
  if (!given.stage || !given.day) FAIL("Fill in both Add a step and Step date.");
  if (given.day > today && !["assessment", "interview"].includes(given.stage)) FAIL("Step date: that date is still ahead.");
  // The same step sent again, because the first answer never arrived, is already saved.
  if (b.where("stage", "application", appId).some((s) => s.stage === given.stage && s.day === given.day && s.state !== "canceled")) return [];
  const open = ["assessment", "interview"].includes(given.stage);
  // A past interview or assessment in the Sheet says it was due, not that it was done.
  return [add("stage", { application: appId, stage: given.stage, round: given.stage === "interview" ? given.round : null, day: given.day, at: moment(b, { h: "Step time" }, given.day, given.at), state: open ? "scheduled" : "done", certainty: "confirmed", source: "Google Sheet" })];
};

// Cells he changed on a row that exists. "set" holds [what it showed, what he typed] per heading.
export function edits(b, name, r, set, today) {
  const t = TABS[name], now = cells(b, name, r, today), mine = {}, theirs = {}, plans = {}, clocks = [], given = {}, more = [], clash = [], a = t.type === "role" ? applicationFor(b, r.id) : null, k = t.type === "person" ? planFor(b, r.id) : null;
  for (const [h, [was, typed]] of Object.entries(set)) {
    const c = t.cols.find((x) => x.h === h);
    // A locked column goes back to what the CRM says.
    if (!c || c.c || text(typed) === now[h]) continue;
    if (c.people) FAIL("With: change who was there on the website.");
    if (c.uses) FAIL("For: change which roles a test counts for on the website.");
    if (c.step) { given[c.step] = read(b, t, c, typed); continue; }
    if (c.clock) { if (text(was) !== now[h]) FAIL(`${h} also changed on the website. Check it there, then type it again.`); clocks.push([c, text(typed)]); continue; }
    const value = c.detail ? text(typed) || null : read(b, t, c, typed), record = c.detail ? contactOf(b, r.id, c.detail) : c.a ? a : c.k ? k : r, type = c.detail ? "contact" : c.a ? "application" : c.k ? "keep" : t.type, key = c.detail ? "value" : c.f ?? c.a ?? c.k;
    if (value === null && !c.detail && field(t, c).need) FAIL(`${h} cannot be empty.`);
    const change = c.detail ? (!value ? record && { do: "archive", type, id: record.id, version: record.version } : record ? edit(type, record, { value }) : add(type, { person: r.id, kind: c.detail, value, status: "unverified" })) : record ? edit(type, record, { [key]: value }) : c.k ? add("keep", { person: r.id, [key]: value }) : null;
    if (text(was) !== now[h]) { clash.push({ h, was: text(was), typed: text(typed), now: now[h], change }); continue; }
    if (c.detail) { if (change) more.push(change); } else (c.a ? theirs : c.k ? plans : mine)[key] = value;
  }
  // A time moves along with its date, unless he typed a new one.
  for (const [c, words] of clocks) mine[c.clock] = moment(b, c, Object.hasOwn(mine, c.on) ? mine[c.on] : r[c.on], words);
  for (const c of t.cols) if (c.clock && r[c.clock] && mine[c.on] !== undefined && mine[c.clock] === undefined) mine[c.clock] = mine[c.on] ? moment(b, c, mine[c.on], clockWords(r[c.clock], b.zone)) : null;
  if (t.type === "task" && mine.role !== undefined) mine.application = mine.role ? applicationFor(b, mine.role)?.id ?? null : null;
  const out = [...(Object.keys(mine).length ? [edit(t.type, r, mine)] : []), ...(Object.keys(plans).length ? [k ? edit("keep", k, plans) : add("keep", { person: r.id, ...plans })] : []), ...more], step = steps(b, t, given, a?.id ?? "@app", today);
  if (!a && (step.length || Object.keys(theirs).length)) out.push(add("application", { role: r.id, route: "unknown", ...theirs }, { as: "app" }));
  else if (Object.keys(theirs).length) out.push(edit("application", a, theirs));
  out.push(...step);
  const label = t.type === "role" ? roleName(b, r) : t.type === "note" ? "this note" : t.type === "attempt" ? `the message to ${b.get("person", r.person)?.name}` : t.type === "role_date" ? roleName(b, b.get("role", r.role)) : r.name ?? r.what ?? "this record";
  // Both sides changed the same cell. The CRM keeps its own value, and he picks later.
  // The same pair of edits seen again is already waiting.
  const asked = new Set(b.all("question").map((q) => q.about)), about = (x) => `edits|${r.id}|${x.h}|${squash(x.typed).slice(0, 60)}|${squash(x.now).slice(0, 40)}`.slice(0, 200);
  for (const x of clash) if (!asked.has(about(x))) out.push(add("question", { kind: "two_edits", state: "open", level: "normal", topic: "recruiting", prompt: `Two different edits to ${label}. Which ${x.h.toLowerCase()} is right?`.slice(0, 400), evidence: `It was ${quote(x.was)}. The CRM now says ${quote(x.now)}. The Sheet says ${quote(x.typed)}.`, source: "Google Sheet", ...(t.type === "person" && { person: r.id }), ...(a && { application: a.id }) }, { about: about(x), choices: [{ say: `Keep ${quote(x.now)}`, changes: [] }, { say: `Use ${quote(x.typed)}`, changes: x.change ? [x.change] : [] }] }));
  return { changes: out, clash };
}

// A row with no ID yet.
export function adds(b, name, row, today) {
  const t = TABS[name], set = { ...t.start }, theirs = {}, plans = {}, clocks = [], given = {}, more = [];
  let people = [], uses = [];
  for (const c of t.cols) {
    const raw = text(row[c.h]);
    if (c.c || !raw) continue;
    if (c.people) people = raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => find.person(b, s));
    else if (c.uses) uses = raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => applicationFor(b, find.role(b, s)) ?? FAIL("For: log the application on the Applications tab first."));
    else if (c.clock) clocks.push([c, raw]);
    else if (c.detail) more.push(add("contact", { person: "@row", kind: c.detail, value: raw, status: "unverified" }));
    else { const v = read(b, t, c, raw); if (c.step) given[c.step] = v; else (c.a ? theirs : c.k ? plans : set)[c.f ?? c.a ?? c.k] = v; }
  }
  for (const [c, words] of clocks) set[c.clock] = moment(b, c, set[c.on], words);
  if (["role", "attempt"].includes(t.type)) set.cycle ??= mainCycle(b)?.id ?? null;
  if (t.type === "meeting" && !people.length) FAIL("With: say who the chat was with.");
  if (t.type === "task" && set.role) set.application = applicationFor(b, set.role)?.id ?? null;
  // One chat is one row, so a planned one is changed to Done instead of being added again.
  if (t.type === "meeting" && set.day && !["interview", "event", "program"].includes(set.purpose)) for (const p of people) { const was = chatOn(b, p, set.day, set.state); if (was) FAIL(`${was.state === "done" ? "A chat" : "A planned chat"} with ${b.get("person", p).name} on ${shortDate(was.day)} is saved already, as ${was.id}. Change that row instead, then delete this one.`); }
  if (t.type === "note" && !set.firm && set.person) set.firm = b.get("person", set.person)?.firm ?? null;
  for (const c of t.cols) if (c.f && field(t, c).need && (set[c.f] ?? null) === null) FAIL(`${c.h} is required.`);
  const step = steps(b, t, given, "@app", today);
  // A test that is still to do is a step on the application too, unless that step is there already.
  const waits = set.state !== "open" ? [] : uses.filter((a) => !b.where("stage", "application", a.id).some((s) => ["assessment", "case"].includes(s.stage) && ["invited", "scheduled"].includes(s.state)));
  return [add(t.type, set, { as: "row" }), ...uses.map((a) => add("assessment_use", { assessment: "@row", application: a.id })), ...waits.map((a) => add("stage", { application: a.id, stage: "assessment", day: set.due_day ?? today, at: set.due_at ?? null, state: set.due_day ? "scheduled" : "invited", certainty: "confirmed", source: "Google Sheet" })), ...(Object.keys(plans).length ? [add("keep", { person: "@row", ...plans })] : []), ...people.map((p) => add("meeting_person", { meeting: "@row", person: p })), ...more, ...(step.length || Object.keys(theirs).length ? [add("application", { role: "@row", route: "unknown", ...theirs }, { as: "app" })] : []), ...step];
}

// A row he deleted. Only a record that nothing else depends on is archived. Anything with history
// comes back, because a slip in a spreadsheet must not hide an application or a conversation.
const NEEDED = { person: [["attempt", "person"], ["reply", "person"], ["meeting_person", "person"], ["note", "person"], ["intro", "giver"], ["intro", "other"], ["support", "person"], ["promise", "person"], ["moment", "person"], ["told", "person"]], firm: [["person", "firm"], ["role", "firm"]], role: [["application", "role"], ["role_date", "role"]], attempt: [["reply", "attempt"], ["meeting", "attempt"], ["attempt", "follows"]], meeting: [["note", "meeting"]] };
export function removal(b, name, r) {
  const type = TABS[name].type, held = (NEEDED[type] ?? []).reduce((n, [t, f]) => n + b.where(t, f, r.id).length, 0);
  if (held) FAIL(`Other records depend on this row, so it was put back. Archive it on the website if you mean it.`);
  return [{ do: "archive", type, id: r.id, version: r.version }, ...[["meeting", "meeting_person", "meeting"], ["assessment", "assessment_use", "assessment"], ["person", "keep", "person"]].filter(([t]) => t === type).flatMap(([, t, f]) => b.where(t, f, r.id).map((w) => ({ do: "archive", type: t, id: w.id, version: w.version })))];
}

// A new row sent twice was saved the first time. What he typed on it since then is an ordinary edit.
export function later(b, name, r, row, today) {
  const t = TABS[name], now = cells(b, name, r, today);
  return Object.fromEntries(t.cols.filter((c) => !c.c && !c.people && !c.uses && text(row[c.h]) && text(row[c.h]) !== now[c.h]).map((c) => [c.h, [now[c.h], row[c.h]]]));
}
// Dates move on by themselves. These are the rows that read differently today.
export const aged = (b, was, today) => [
  ...b.all("role").filter((r) => { const x = nextDate(b, r, was), y = nextDate(b, r, today); return x?.day !== y?.day || x?.what !== y?.what; }).map((row) => ({ type: "role", row })),
  ...b.all("keep").filter((k) => k.not_before && k.not_before > was !== k.not_before > today).map((k) => b.get("person", k.person)).filter(Boolean).map((row) => ({ type: "person", row })),
];

// Which rows look different after these records changed.
export function touched(b, list) {
  const out = new Map(), hit = (type, r) => { if (r && TAB[type]) out.set(type + r.id, { tab: TAB[type], id: r.id, row: r }); }, at = (type, id) => hit(type, b.get(type, id)), many = (type, f, id) => { for (const r of b.where(type, f, id)) hit(type, r); };
  const tests = (role) => { const a = applicationFor(b, role); if (a) for (const u of b.where("assessment_use", "application", a.id)) at("assessment", u.assessment); };
  const look = {
    firm: (r) => { at("firm", r.id); many("person", "firm", r.id); many("role", "firm", r.id); many("note", "firm", r.id); many("moment", "firm", r.id); for (const x of b.where("role", "firm", r.id)) { many("role_date", "role", x.id); many("task", "role", x.id); tests(x.id); } for (const p of b.where("person", "firm", r.id)) { many("attempt", "person", p.id); many("promise", "person", p.id); } },
    person: (r) => { at("person", r.id); at("firm", r.firm); for (const [t, f] of [["attempt", "person"], ["note", "person"], ["task", "person"], ["promise", "person"], ["intro", "giver"], ["intro", "other"], ["moment", "person"]]) many(t, f, r.id); for (const w of b.where("meeting_person", "person", r.id)) at("meeting", w.meeting); },
    role: (r) => { at("role", r.id); at("firm", r.firm); many("role_date", "role", r.id); many("task", "role", r.id); tests(r.id); },
    role_date: (r) => { at("role_date", r.id); at("role", r.role); }, contact: (r) => at("person", r.person), keep: (r) => at("person", r.person),
    application: (r) => { at("role", r.role); at("firm", b.get("role", r.role)?.firm); many("role_date", "role", r.role); }, stage: (r) => at("role", b.get("application", r.application)?.role),
    attempt: (r) => { at("attempt", r.id); at("person", r.person); }, reply: (r) => { at("person", r.person); at("attempt", r.attempt); },
    meeting: (r) => { at("meeting", r.id); for (const w of b.where("meeting_person", "meeting", r.id)) at("person", w.person); }, meeting_person: (r) => { at("meeting", r.meeting); at("person", r.person); },
    note: (r) => { at("note", r.id); at("meeting", r.meeting); at("person", r.person); }, assessment_use: (r) => at("assessment", r.assessment), cycle: (r) => { many("role", "cycle", r.id); many("attempt", "cycle", r.id); },
  };
  for (const { type, row } of list) (look[type] ?? ((r) => at(type, r.id)))(row);
  return [...out.values()];
}
// The read-only tab with what is waiting for him. Dot can read it too.
export const waiting = (b, today) => pending(b, today).map((q) => ({ id: q.id, ask: q.ask, known: q.known ?? "", choices: [...q.choices, "Ask me later"].join(" | "), priority: say(q.level), by: q.by ?? "", about: q.name ?? "" }));
