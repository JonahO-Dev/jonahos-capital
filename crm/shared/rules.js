// Every write goes through here, whoever asks for it. These functions decide what
// changes. They never touch the database, so the same rules run on the server, in
// the preview and in the tests.
import { AHEAD, PREP, STAGES, TYPES, numberOf, plain, say, squash, sure } from "./model.js";
import { checkPrep, fillPrep, followPrep, headPrep } from "./prep-rules.js";
import { DOING, cameFrom } from "./views.js";

export class Refusal extends Error {
  constructor(code, message, more = {}) {
    super(message);
    this.code = code;
    this.more = more;
  }
}
const refuse = (code, message, more) => {
  throw new Refusal(code, message, more);
};

export const isDay = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T12:00:00Z");
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s;
};
const idOf = (type) => new RegExp("^" + TYPES[type].code + "\\d{4,}$");

function one(f, raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const bad = (why) => refuse("value", `${f.label}: ${why}`);
  if (f.as === "text" || f.as === "long") {
    if (!["string", "number"].includes(typeof raw)) bad("use plain text.");
    let s = String(raw).replaceAll("\0", "").replace(/\r\n?/g, "\n").trim();
    if (f.as === "text") s = s.replace(/\s+/g, " ");
    if (s.length > f.max) bad(`keep it under ${f.max} characters.`);
    if (f.web && !/^https?:\/\/[^\s]+$/i.test(s)) bad("use a full web address that starts with https://");
    return s || null;
  }
  if (f.as === "pick") return f.values.includes(raw) ? raw : bad(`choose one of ${f.values.map((v) => say(v)).join(", ")}.`);
  if (f.as === "date") return isDay(String(raw)) ? String(raw) : bad("use a real date, such as 2027-01-15.");
  if (f.as === "time") {
    const d = new Date(raw);
    if (!/(Z|[+-]\d{2}:?\d{2})$/.test(String(raw)) || Number.isNaN(+d)) bad("use a full time with its time zone.");
    return d.toISOString().slice(0, 19) + "Z";
  }
  if (f.as === "num") {
    const n = Number(raw);
    return Number.isInteger(n) && n >= f.min && n <= f.max ? n : bad(`use a whole number from ${f.min} to ${f.max}.`);
  }
  if (f.as === "yes") return raw === true || raw === 1 || raw === "yes" || raw === "1" ? 1 : 0;
  if (f.as === "link") return /^@[a-z0-9_]+$/.test(raw) || idOf(f.to).test(raw) ? raw : bad("choose an existing record.");
}

// Checks one set of values. With whole, fills the gaps and insists on what is required.
export function clean(type, set, whole) {
  const def = TYPES[type];
  const out = {};
  for (const [k, raw] of Object.entries(set ?? {})) {
    const f = Object.hasOwn(def.fields, k) ? def.fields[k] : refuse("field", `${def.name} has no field called ${k}.`);
    if (f.kept) refuse("field", `${f.label} is worked out from other records, so it cannot be set directly.`);
    out[k] = one(f, raw);
  }
  for (const [k, f] of Object.entries(def.fields)) {
    if (whole && out[k] === undefined) out[k] = null;
    if (f.need && !f.kept && out[k] === null) refuse("missing", `${f.label} is required.`, { field: k });
  }
  if (type === "contact" && /@/.test(out.value)) out.value = out.value.toLowerCase();
  return out;
}

// An application's status always comes from its dated stages, never from typing. A canceled
// step and a guess change nothing. After an ending, only a new submission, an interview or
// an offer opens it again, so a late receipt cannot bring a rejected application back. An
// interview that was only booked opens it again if it was saved after the ending, not before.
const REOPENS = ["submitted", "interview", "offer"];
export function statusOf(stages) {
  const order = (s) => (STAGES[s.stage].end ? 9 : STAGES[s.stage].rank);
  const number = (s) => numberOf(s.id);
  let status = "planned", rank = -1, ended = null;
  for (const s of stages.filter((x) => x.state !== "canceled" && sure(x)).sort((a, b) => a.day.localeCompare(b.day) || order(a) - order(b) || a.id.localeCompare(b.id))) {
    const def = STAGES[s.stage];
    if (def.end) [status, ended] = [def.status, s];
    else if (ended && (s.day <= ended.day || !REOPENS.includes(s.stage) || (s.state !== "done" && number(s) < number(ended)))) continue;
    else if (ended || def.rank >= rank) {
      [status, rank, ended] = [def.status, def.rank, null];
      if (["assessment", "case"].includes(s.stage) && s.state === "done") status = "submitted";
    }
  }
  return status;
}
const ORIGIN = { email: "a cold or named email", linkedin: "LinkedIn", in_person: "meeting in person", introduction: "an introduction", event: "an event", existing: "an existing relationship" };
const LEVEL = ["prospect", "contacted", "responded", "warm", "strong"];
const later = (a, b) => (!a || (b && b > a) ? b : a);
// What a finished meeting says about a relationship. An interviewer has met him, and a
// speaker has seen him in a room. Neither makes a warm contact.
const TALK = { networking: "warm", mentoring: "warm", peer: "warm", interview: "responded", program: "contacted", event: "contacted" };

// Turns requested changes into exact row versions, including everything that follows
// from them. Nothing is ever deleted. Archiving hides a record and keeps its history.
export async function plan(read, changes, who) {
  if (!Array.isArray(changes) || !changes.length) refuse("empty", "There is nothing to save.");
  // Bringing in the old workbook is one save. Everything else stays small enough to undo.
  if (changes.length > (who.bulk ? 300 : 60) && !who.setup) refuse("many", "Save fewer changes at once.");
  const rows = new Map(), names = {}, direct = [], certain = new Set();
  const key = (type, id) => type + ":" + id;
  const get = async (type, id) => (id ? rows.get(key(type, id))?.after ?? (await read.get(type, id)) : null);
  const where = async (type, field, value, ever) => {
    const found = new Map((await read.where(type, field, value, ever)).map((r) => [r.id, r]));
    for (const r of rows.values()) if (r.type === type) r.after[field] === value && (ever || !r.after.archived) ? found.set(r.id, r.after) : found.delete(r.id);
    return [...found.values()];
  };
  const all = async (type) => {
    const found = new Map((await read.all(type)).map((r) => [r.id, r]));
    for (const r of rows.values()) if (r.type === type) r.after.archived ? found.delete(r.id) : found.set(r.id, r.after);
    return [...found.values()];
  };
  const put = (type, id, before, after) => {
    const k = key(type, id), was = rows.has(k) ? rows.get(k).before : before;
    rows.set(k, { type, id, before: was, after: { ...after, id, version: (was?.version ?? 0) + 1 } });
    return rows.get(k);
  };
  const patch = async (type, id, set) => {
    const now = await get(type, id);
    if (now && Object.entries(set).some(([k, v]) => now[k] !== v)) put(type, id, now, { ...now, ...set });
  };
  const add = async (type, set, extra = {}) => {
    const id = await read.nextId(type, TYPES[type].code);
    return put(type, id, null, { ...set, ...extra, archived: 0 });
  };
  // "@maren" in a link means a record added earlier in the same save. "@today" is his local date.
  const fill = (def, set) => Object.fromEntries(Object.entries(set ?? {}).map(([k, v]) => {
    const as = Object.hasOwn(def.fields, k) && def.fields[k].as;
    if (typeof v !== "string" || !/^@[a-z0-9_]+$/.test(v) || !["link", "date"].includes(as)) return [k, v];
    return [k, as === "date" ? who.day : names[v.slice(1)] ?? refuse("link", "A new record points to something that was not saved.")];
  }));

  // Offers are his alone to accept or decline, wherever the request comes from.
  const guard = (type, row, c) => {
    const his = (type === "stage" && ["accepted", "declined"].includes(row.stage)) || (type === "question" && row.kind === "offer" && row.state !== "open");
    if (his && !(who.owner && c.confirm === true)) refuse("owner", "Only the owner can accept or decline an offer, and only on the website.");
  };

  for (const c of changes) {
    const def = Object.hasOwn(TYPES, c?.type) ? TYPES[c.type] : refuse("type", "Unknown kind of record.");
    const set = fill(def, c.set);
    const label = def.name.toLowerCase();
    if (c.do === "add") {
      fillPrep(c.type, set, who.day);
      const { key: made, ...given } = set, own = TYPES[c.type].fields.key?.kept, values = clean(c.type, own ? given : set, true);
      if (own) values.key = made;
      guard(c.type, values, c);
      const row = await add(c.type, values, c.type === "application" ? { status: "planned", sent_day: null } : c.type === "question" ? { choices: c.choices ? JSON.stringify(c.choices) : null, about: one(TYPES.question.fields.about, c.about) } : {});
      if (c.sure === true) certain.add(key(c.type, row.id));
      if (c.as) names[c.as] = row.id;
      direct.push(row);
      continue;
    }
    const now = await get(c.type, c.id);
    if (!now) refuse("gone", `That ${label} no longer exists.`);
    if (!rows.has(key(c.type, c.id)) && now.version !== c.version)
      refuse("conflict", `This ${label} changed after you opened it.`, { type: c.type, id: c.id, current: now });
    if (c.do === "edit") {
      if (now.archived) refuse("archived", `This ${label} is archived. Restore it first.`);
      fillPrep(c.type, set, who.day, now);
      const { key: made, ...given } = set, own = TYPES[c.type].fields.key?.kept, values = clean(c.type, own ? given : set);
      if (own && made) values.key = made;
      if (c.type === "question" && c.choices) Object.assign(values, { choices: JSON.stringify(c.choices), about: one(TYPES.question.fields.about, c.about) ?? now.about });
      guard(c.type, now, c);
      guard(c.type, { ...now, ...values }, c);
      if (c.sure === true) certain.add(key(c.type, c.id));
      // A chat that turns out to come from somewhere else no longer credits a message.
      if (c.type === "meeting" && values.came_from && values.came_from !== now.came_from && now.attempt && values.attempt === undefined) values.attempt = null;
      if (Object.entries(values).some(([k, v]) => (now[k] ?? null) !== v)) direct.push(put(c.type, c.id, now, { ...now, ...values }));
    } else if (c.do === "archive" || c.do === "restore") {
      const archived = +(c.do === "archive");
      guard(c.type, now, c);
      if (now.archived !== archived) direct.push(put(c.type, c.id, now, { ...now, archived }));
    } else refuse("do", "Unknown action.");
  }

  // Links must point at records that exist, and some records may exist only once.
  for (const { type, id, before, after } of [...rows.values()]) {
    if (after.archived) continue;
    const { fields, one: only } = TYPES[type];
    for (const [k, f] of Object.entries(fields)) if (f.as === "link" && after[k] && after[k] !== before?.[k]) {
      const to = await get(f.to, after[k]);
      if (!to || to.archived) refuse("link", `${f.label}: that record ${to ? "is archived" : "does not exist"}.`, { field: k });
      if (to.id === id) refuse("link", `${f.label}: a record cannot point to itself.`, { field: k });
    }
    if (!only || !after[only.by] || (before && !before.archived && [only.by, ...only.and].every((k) => before[k] === after[k]))) continue;
    const twin = (await where(type, only.by, after[only.by], only.ever)).find((r) => r.id !== id && only.and.every((k) => (r[k] ?? null) === (after[k] ?? null)));
    if (twin) refuse("duplicate", only.say, { type, id: twin.id });
  }

  // Facts that must agree with each other, whoever saves them. Only what this save changes
  // is checked, so an older record can still be corrected one step at a time.
  const no = (why, field) => refuse("value", why, { field });
  for (const { type, id, before, after: x } of [...rows.values()]) {
    if (x.archived) { if (type === "stage" && before && !before.archived) await checkPrep({ type, id, before, after: x }, { get, where, moved: () => true, today: who.day, no }); continue; }
    const def = TYPES[type], moved = (...keys) => !before || !!before.archived || keys.some((k) => (before[k] ?? null) !== (x[k] ?? null)), ahead = x.day && x.day > who.day;
    for (const [k, f] of Object.entries(def.fields)) if (f.as === "time" && x[k] && moved(k, f.on) && !(x[f.on] && Math.abs(Date.parse(x[k]) - Date.parse(x[f.on] + "T12:00:00Z")) <= 26 * 36e5)) no(`${f.label}: that time does not fall on the date.`, k);
    if (def.set || type === "stage") await checkPrep({ type, id, before, after: x }, { get, where, moved, today: who.day, no });
    const linked = x.attempt && ["reply", "meeting"].includes(type) && moved("attempt", "person", "day", "came_from") ? await get("attempt", x.attempt) : null;
    if (type === "attempt") {
      if (moved("day") && ahead) no("Sent: that date is still ahead.", "day");
      if (x.follows && moved("follows", "person", "channel", "step", "day")) {
        const first = await get("attempt", x.follows);
        if (x.step !== "follow_up") no("Only a follow-up can follow an earlier message.", "follows");
        if (first.person !== x.person || first.channel !== x.channel || first.day > x.day) no("Follows up on: choose an earlier message to the same person, sent the same way.", "follows");
      }
    }
    if (type === "reply") {
      if (moved("day") && ahead) no("Received: that date is still ahead.", "day");
      if (linked && (linked.person !== x.person || linked.day > x.day)) no("Message they answered: choose one sent to this person before the reply.", "attempt");
    }
    if (type === "meeting") {
      if (moved("state", "day") && x.state === "done" && ahead) no("This chat is still ahead. Save it as scheduled.", "state");
      if (linked) {
        const seats = await where("meeting_person", "meeting", id);
        if (linked.day > x.day || (seats.length && !seats.some((w) => w.person === linked.person))) no("Message that led to it: choose one sent to someone on this chat, before it took place.", "attempt");
        // A chat keeps the origin of the message that led to it. An introduction that arrived by
        // email is still an introduction, so "email" is saved as what that email really was.
        const from = cameFrom(linked);
        if (from !== "other" && x.came_from !== from) {
          if (x.came_from !== linked.channel) no(`That message came from ${ORIGIN[from]}, so this chat cannot be marked as ${say(x.came_from).toLowerCase()}.`, "came_from");
          x.came_from = from;
        }
      }
    }
    if (type === "stage") {
      if (moved("stage", "state") && !AHEAD.includes(x.stage) && x.state !== "done") no(`${STAGES[x.stage].say}: this step has either happened or not.`, "state");
      if (moved("state", "day") && x.state === "done" && ahead) no("That date is still ahead. Save it as scheduled.", "day");
      if (moved("stage", "round") && x.round && x.stage !== "interview") no("Only an interview has a round.", "round");
      if (moved("stage", "round", "day", "at", "application", "state") && x.state !== "canceled") {
        const twin = (await where("stage", "application", x.application)).find((r) => r.id !== id && r.state !== "canceled" && r.stage === x.stage && (r.round ?? null) === (x.round ?? null) && r.day === x.day && (!r.at || !x.at || r.at === x.at));
        if (twin) refuse("duplicate", "That step is already recorded.", { type, id: twin.id });
      }
    }
    // The same firm, person or role added twice splits its history. He can still insist.
    if (certain.has(key(type, id))) continue;
    const like = (say, found) => found && refuse("twin", `${say} Open that record, or save again to add this one as well.`, { type, id: found.id });
    const other = (list) => list.filter((r) => r.id !== id);
    if (type === "firm" && moved("name")) {
      const names = (f) => [f.name, ...(f.aliases ?? "").split(",")].map(squash).filter(Boolean);
      like(`${x.name} is already saved.`, other(await all("firm")).find((f) => names(f).includes(squash(x.name))));
    }
    // The same question in slightly different words would count twice. Other numbers make another version.
    if (type === "drill" && moved("text", "topic") && !x.variant && !who.setup) { const bag = (d) => new Set(d.key.split(" ")), mine = bag(x); like("Almost the same question is in the bank.", other(await where("drill", "topic", x.topic)).find((d) => { const have = bag(d), both = [...mine].filter((w) => have.has(w)).length; return both >= 5 && both >= 0.85 * Math.max(have.size, mine.size); })); }
    if (type === "person" && moved("name", "firm")) like(`${x.name} is already saved${x.firm ? " at this firm" : ""}.`, other(x.firm ? await where("person", "firm", x.firm) : await where("person", "name", x.name)).find((p) => plain(p.name) === plain(x.name)));
    if (type === "role" && moved("name", "firm", "cycle", "office", "team", "requisition")) like(`${x.name} is already saved for this firm, office and cycle.`, other(await where("role", "firm", x.firm)).find((r) => plain(r.name) === plain(x.name) && r.kind === x.kind && ["cycle", "office", "team"].every((k) => squash(r[k]) === squash(x[k])) && !(r.requisition && x.requisition && squash(r.requisition) !== squash(x.requisition))));
  }

  // What follows from those changes.
  // An import keeps the relationship exactly as he rated it.
  const lift = async (id, level, day) => {
    const p = who.setup ? null : await get("person", id);
    if (p) await patch("person", id, { strength: LEVEL.indexOf(p.strength) < LEVEL.indexOf(level) ? level : p.strength, last_day: later(p.last_day, day) });
  };
  const bounced = async (a) => a.delivery === "bounced" || (await where("reply", "person", a.person)).some((r) => r.kind === "bounce" && r.attempt === a.id);
  const offers = async (app) => (await where("question", "kind", "offer")).filter((q) => q.state === "open" && (q.application === app || q.choices?.includes(`"${app}"`)));
  for (const r of [...rows.values()]) {
    const now = r.after, fresh = !r.before;
    if (r.type === "stage" && now.stage === "offer" && now.archived && !r.before.archived) for (const q of await offers(now.application)) await patch("question", q.id, { state: "dismissed" });
    if (now.archived) continue;
    if (TYPES[r.type].set) await followPrep(r, { get, where, patch });
    if (r.type === "attempt" && fresh && !(await bounced(now))) await lift(now.person, "contacted", now.day);
    if (r.type === "reply" && fresh && now.kind === "personal") await lift(now.person, "responded", now.day);
    if (r.type === "note" && fresh && now.kind === "conversation" && now.person && now.day) await lift(now.person, "responded", now.day);
    if (r.type === "meeting" && now.state === "done" && r.before?.state !== "done")
      for (const seat of await where("meeting_person", "meeting", r.id)) await lift(seat.person, TALK[now.purpose], now.day);
    if (r.type === "meeting_person" && fresh) {
      const m = await get("meeting", now.meeting);
      if (m?.state === "done") await lift(now.person, TALK[m.purpose], m.day);
    }
    if (r.type === "stage" && fresh && now.stage === "offer" && !who.setup && sure(now) && !(await offers(now.application)).length) {
      const role = await get("role", (await get("application", now.application))?.role), firm = await get("firm", role?.firm), about = `offer|${now.application}|${now.day}`;
      const answer = (stage) => [{ do: "add", type: "stage", confirm: true, set: { application: now.application, stage, day: "@today", state: "done", certainty: "confirmed" } }];
      await add("question", { ...clean("question", { kind: "offer", state: "open", prompt: `Accept or decline the offer from ${firm?.name ?? "this firm"}?`, detail: role?.name, application: now.application, level: "high" }, true),
        choices: JSON.stringify([{ say: "Accept", changes: answer("accepted") }, { say: "Decline", changes: answer("declined") }]), about: (await where("question", "about", about)).length ? null : about });
    }
    if (r.type === "stage" && fresh && STAGES[now.stage].end) for (const q of await offers(now.application)) await patch("question", q.id, { state: "answered", answer: STAGES[now.stage].say });
  }
  // Taking evidence away lowers a relationship again, but only if that evidence is what
  // raised it. A level he chose himself stays.
  const evidence = async (person, look) => {
    let level = "prospect", day = null;
    const seen = (l, d) => { if (LEVEL.indexOf(l) > LEVEL.indexOf(level)) level = l; day = later(day, d); };
    const replies = await look.where("reply", "person", person);
    for (const a of await look.where("attempt", "person", person)) if (a.delivery !== "bounced" && !replies.some((r) => r.kind === "bounce" && r.attempt === a.id)) seen("contacted", a.day);
    for (const r of replies) if (r.kind === "personal") seen("responded", r.day);
    for (const n of await look.where("note", "person", person)) if (n.kind === "conversation" && n.day) seen("responded", n.day);
    for (const w of await look.where("meeting_person", "person", person)) {
      const m = await look.get("meeting", w.meeting);
      if (m && !m.archived && m.state === "done") seen(TALK[m.purpose], m.day);
    }
    return { level, day };
  };
  const recheck = new Set();
  for (const { type, id, before, after } of who.setup ? [] : [...rows.values()]) {
    if (!before && !(type === "reply" && after.kind === "bounce")) continue;
    if (["attempt", "reply", "note", "meeting_person"].includes(type)) for (const r of [before, after]) if (r?.person) recheck.add(r.person);
    if (type === "meeting") for (const w of await read.where("meeting_person", "meeting", id)) recheck.add(w.person);
  }
  for (const id of recheck) {
    const p = await get("person", id), was = await evidence(id, read), is = await evidence(id, { get, where });
    if (!p) continue;
    await patch("person", id, {
      strength: LEVEL.indexOf(is.level) < LEVEL.indexOf(was.level) && p.strength === was.level ? is.level : p.strength,
      last_day: was.day && p.last_day === was.day && (is.day ?? "") < was.day ? is.day : p.last_day,
    });
  }
  // One fact is often written down in two places: a step and its test, or a test and the task to do
  // it. Finishing one finishes the other in the same save, so nothing that is over stays on his list.
  const ours = who.setup ? [] : [...rows.values()].filter((r) => !r.after.archived), TESTS = ["assessment", "case"], waits = (x) => ["invited", "scheduled"].includes(x.state);
  const testsOf = async (app) => (await Promise.all((await where("assessment_use", "application", app)).map((u) => get("assessment", u.assessment)))).filter((t) => t && !t.archived), firmOf = async (app) => get("firm", (await get("role", (await get("application", app))?.role))?.firm);
  // The name a test gets until someone says what it is. Once the real one is saved, this one gives way.
  const stub = (stage, firm) => `${STAGES[stage].say}, ${firm?.name ?? "firm not saved"}`.slice(0, 120);
  const settle = async (test, state) => {
    for (const u of await where("assessment_use", "assessment", test.id)) {
      for (const x of await where("stage", "application", u.application)) if (TESTS.includes(x.stage) && waits(x)) await patch("stage", x.id, { state: state === "expired" ? "canceled" : "done", ...(x.day > who.day && { day: who.day, at: null }) });
      if (state === "done") for (const t of await where("task", "application", u.application)) if (t.state === "open" && sameJob(t, test, await firmOf(u.application))) await patch("task", t.id, { state: "done" });
    }
  };
  for (const { type, id, before: was, after: now } of ours) {
    if (type === "stage" && TESTS.includes(now.stage) && now.state !== "canceled") {
      const list = await testsOf(now.application), open = list.filter((t) => t.state === "open");
      if (now.state === "done" && was?.state !== "done" && open.length === 1) await patch("assessment", open[0].id, { state: "done", done_day: now.day });
      // A test he was asked to do is listed with its deadline, however it was saved.
      if (!was && waits(now) && sure(now) && !list.some((t) => ["open", "unclear"].includes(t.state))) {
        const due = now.state === "scheduled";
        const test = await add("assessment", clean("assessment", { name: stub(now.stage, await firmOf(now.application)), state: "open", due_day: due ? now.day : null, due_at: due ? now.at : null, note: now.note, source: now.source }, true));
        await add("assessment_use", clean("assessment_use", { assessment: test.after.id, application: now.application }, true));
      }
    }
    if (type === "assessment_use" && !was) {
      const test = await get("assessment", now.assessment), firm = await firmOf(now.application), names = TESTS.map((s) => stub(s, firm));
      if (test?.state === "open" && !names.includes(test.name)) for (const u of await where("assessment_use", "application", now.application)) {
        const old = u.id !== id && (await get("assessment", u.assessment));
        if (!old || old.archived || old.state !== "open" || old.id === test.id || !names.includes(old.name)) continue;
        await patch("assessment", test.id, { due_day: test.due_day ?? old.due_day, due_at: test.due_day ? test.due_at : old.due_at, note: test.note ?? old.note });
        await patch("assessment_use", u.id, { archived: 1 });
        await patch("assessment", old.id, { archived: 1 });
      }
    }
    if (type === "assessment" && ["open", "unclear"].includes(was?.state) && ["done", "waived", "expired"].includes(now.state)) await settle({ ...now, id }, now.state);
    if (type === "task" && was?.state === "open" && now.state === "done" && now.application && DOING.test(now.name)) {
      const open = (await testsOf(now.application)).filter((t) => t.state === "open");
      if (open.length === 1 && sameJob(now, open[0], await firmOf(now.application))) { await patch("assessment", open[0].id, { state: "done", done_day: who.day }); await settle(open[0], "done"); }
    }
    // Once an application has ended, what was still to be done for it no longer is.
    if (type === "stage" && STAGES[now.stage].end && now.stage !== "accepted" && sure(now) && (!was || was.archived || was.stage !== now.stage)) for (const t of await where("task", "application", now.application)) if (t.state === "open" && !direct.some((d) => d.id === t.id)) await patch("task", t.id, { state: "dropped" });
  }
  const apps = new Set();
  for (const r of rows.values()) if (r.type === "stage") for (const s of [r.before, r.after]) if (s) apps.add(s.application);
  for (const id of apps) {
    const stages = await where("stage", "application", id);
    const sent = stages.filter((s) => ["submitted", "receipt"].includes(s.stage) && sure(s)).map((s) => s.day).sort()[0] ?? null;
    await patch("application", id, { status: statusOf(stages), sent_day: sent });
  }
  const writes = [...rows.values()];
  if (writes.length) for (const w of writes) w.do = !w.before ? "add" : w.after.archived > w.before.archived ? "archive" : w.after.archived < w.before.archived ? "restore" : "edit";
  // What was dropped along the way is named, so that it never happens quietly.
  const gone = writes.filter((w) => w.type === "task" && w.before?.state === "open" && w.after.state === "dropped" && !direct.some((d) => d.id === w.id)).map((w) => w.after.name);
  return { writes, names, summary: writes.length ? `${await headline(get, direct.length ? direct : writes)}${gone.length ? `. No longer needed: ${gone.join(", ")}` : ""}`.slice(0, 300) : "" };
}
// A task and a test are one job when he does it himself and they share a word that says what it is.
const DULL = new Set("finish complete submit record take interview application apply first round final firm summer analyst with your that this from once before after arrives".split(" "));
const kernel = (s, firm) => { const own = new Set(plain(firm?.name).split(" ")); return plain(s).split(" ").map((w) => w.replace(/s$/, "")).filter((w) => w.length > 3 && !DULL.has(w) && !own.has(w)); };
const sameJob = (task, test, firm) => { const have = new Set(kernel(`${test.name} ${test.provider ?? ""}`, firm)); return DOING.test(task.name) && kernel(task.name, firm).some((w) => have.has(w)); };

async function headline(get, list) {
  const say1 = async ({ type, before, after: x }) => {
    const app = async (id) => {
      const role = await get("role", (await get("application", id))?.role);
      return role ? `${(await get("firm", role.firm))?.name ?? ""}, ${role.name}` : "an application";
    };
    const who = async (id) => (await get("person", id))?.name ?? "someone";
    const verb = !before ? "Added" : x.archived > before.archived ? "Archived" : x.archived < before.archived ? "Restored" : "Updated";
    if (TYPES[type].set) return headPrep({ type, before, after: x }, get, verb);
    if (type === "stage") return `${verb === "Added" ? "" : verb + " "}${x.round && x.stage === "interview" ? say(x.round) : STAGES[x.stage].say}${x.stage === "interview" && x.state === "scheduled" ? " scheduled" : x.state === "canceled" ? " canceled" : x.stage === "interview" && x.state === "invited" ? " invitation" : ""}: ${await app(x.application)}`;
    if (type === "application") return `${verb} application: ${await app(x.id)}`;
    if (type === "note") return `${verb} note${x.person ? " on " + (await who(x.person)) : ""}`;
    if (type === "meeting_person" || type === "meeting") return `${verb} chat${x.person ? " with " + (await who(x.person)) : x.name ? ": " + x.name : ""}`;
    if (type === "promise") return `${verb} promise: ${x.what}`;
    if (type === "reply") return `${before && !before.settled && x.settled ? "Answered" : "Reply from"} ${await who(x.person)}`;
    if (type === "attempt") return `${say(x.step, "attempt")} to ${await who(x.person)}`;
    if (type === "task") return x.state === "done" && before?.state !== "done" ? `Finished: ${x.name}` : `${verb} task: ${x.name}`;
    if (type === "question" && before) return x.state !== "open" ? `Answered: ${x.prompt}` : x.snooze_day ? `Ask again on ${x.snooze_day}: ${x.prompt}` : `Ask now: ${x.prompt}`;
    if (["contact", "tie", "support", "job"].includes(type)) return `${verb} ${TYPES[type].name.toLowerCase()} for ${await who(x.person)}`;
    if (type === "intro") return `${verb} introduction from ${await who(x.giver)}`;
    if (type === "keep") return x.not_before && x.not_before !== before?.not_before ? `${await who(x.person)}: not before ${x.not_before}` : x.every && x.every !== before?.every ? `${await who(x.person)}: ${say(x.every, "keep").toLowerCase()}` : `Updated your plan for ${await who(x.person)}`;
    if (type === "moment") return `${verb === "Updated" && x.spent && !before.spent ? "Mentioned" : verb} news${x.person ? ` about ${await who(x.person)}` : x.firm ? ` at ${(await get("firm", x.firm))?.name}` : ""}: ${x.what}`;
    if (type === "told") return `${x.state === "told" ? "Told" : "Not needed for"} ${await who(x.person)}: ${(await get("milestone", x.milestone))?.name}`;
    if (["person", "firm"].includes(type)) return `${verb} ${x.name}`;
    return `${verb} ${TYPES[type].name.toLowerCase()}${x.name ?? x.prompt ? ": " + (x.name ?? x.prompt) : ""}`;
  };
  const rank = ["stage", "application", "meeting_person", "reply", "attempt", "moment", "told", "person", "round", "session", "answer", "mistake", "review"];
  const place = (r) => (rank.includes(r.type) ? rank.indexOf(r.type) : 20);
  const lines = [];
  for (const r of [...list].sort((a, b) => place(a) - place(b))) {
    const s = await say1(r);
    if (!lines.includes(s)) lines.push(s);
  }
  return (lines[0] + (lines.length > 1 ? ` and ${lines.length - 1} more` : "")).slice(0, 300);
}

// Puts back exactly what one saved change replaced, as new versions.
export async function planUndo(read, change, revisions) {
  if (change.undone) refuse("undone", "This change was already undone.");
  if (change.who === "setup") refuse("import", "This is the import of your records, so it cannot be undone in one step. Change or archive single records instead.");
  const writes = [];
  for (const r of revisions) {
    const now = await read.get(r.type, r.id);
    // Taking back something that later records stand on would leave them with nothing under them.
    if ((TYPES[r.type].set || r.type === "stage") && r.version === 1) for (const t of PREP) for (const [k, f] of Object.entries(TYPES[t].fields)) if (f.as === "link" && f.to === r.type && (await read.where(t, k, r.id)).some((x) => !revisions.some((y) => y.type === t && y.id === x.id))) refuse("needed", `Something saved later belongs to this ${TYPES[r.type].name.toLowerCase()}. Undo or archive that first.`, { type: r.type, id: r.id });
    if (now?.version !== r.version) refuse("newer", "Part of this changed again afterwards. Open the record and use its history instead.", { type: r.type, id: r.id });
    const old = r.version > 1 ? await read.version(r.type, r.id, r.version - 1) : { ...now, archived: 1 };
    writes.push({ type: r.type, id: r.id, before: now, after: { ...old, id: r.id, version: now.version + 1 }, do: "undo" });
  }
  return { writes, summary: ("Undid: " + change.summary).slice(0, 300) };
}

// Answering a question saves the change that answer stands for. If another source already
// recorded that step, the answer only closes the question.
export function answerTo(question, index, recorded) {
  if (!question || question.state !== "open") refuse("answered", "This question is already closed.");
  const choice = JSON.parse(question.choices ?? "[]")[index];
  if (!choice) refuse("choice", "Pick one of the listed answers.");
  const changes = recorded ? [] : (choice.changes ?? []).map((c) => ({ ...c }));
  // Offer questions close themselves when the stage is saved.
  if (question.kind !== "offer") changes.push({ do: "edit", type: "question", id: question.id, version: question.version, set: { state: "answered", answer: choice.say } });
  return changes;
}

// One save, start to finish. The store is the live database or the preview's memory.
// A repeated request returns the first result and changes nothing.
export async function save(store, ask) {
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(ask.request ?? "")) refuse("request", "This save has no request number.");
  if (!isDay(String(ask.day))) refuse("day", "This save has no local date.");
  for (let tries = 0; ; tries++) {
    const done = await store.done(ask.request);
    if (done) return { ...done, repeated: true };
    const read = await store.reader(ask.changes ?? []);
    let made, old = null;
    if (ask.undo) {
      old = await store.change(ask.undo);
      if (!old) refuse("gone", "That change is not in the history.");
      made = await planUndo(read, old, await store.revisions(ask.undo));
    } else if (ask.answer) {
      const q = await read.get("question", ask.answer.id), changes = answerTo(q, ask.answer.choice);
      // A record may have moved on since the question was asked. The answer still applies when
      // the fields it changes have not, and is refused when they have. Setting a record aside takes
      // it as it is now, and the usual rules still refuse that when something depends on it.
      // Another question that this answer settles may have been answered or put off meanwhile.
      for (const c of changes.filter((x) => x.type === "question" && x.do === "edit" && x.id !== q?.id)) { const now = await read.get("question", c.id); if (now?.state === "open") c.version = now.version; else changes.splice(changes.indexOf(c), 1); }
      for (const c of changes) if (["edit", "archive"].includes(c.do) && c.type !== "question") {
        const now = await read.get(c.type, c.id);
        if (!now || now.version === c.version) continue;
        const then = c.do === "edit" && (await read.version(c.type, c.id, c.version));
        if (c.do === "edit" && (now.archived || !then || Object.keys(c.set).some((k) => (then[k] ?? null) !== (now[k] ?? null)))) refuse("stale", "The record this question is about has changed since it was asked. Open it to check, then answer None of these.", { type: c.type, id: c.id });
        c.version = now.version;
      }
      try {
        made = await plan(read, changes, ask);
      } catch (e) {
        if (e.code !== "duplicate" || e.more.type !== "stage" || q.kind === "offer") throw e;
        made = await plan(await store.reader([]), answerTo(q, ask.answer.choice, true), ask);
      }
    } else made = await plan(read, ask.changes, ask);
    if (!made.writes.length) return { seq: null, rows: [], summary: "Nothing changed" };
    const at = ask.at ?? new Date().toISOString().slice(0, 19) + "Z";
    const change = { request: ask.request, at, who: ask.who, reason: ask.reason ? String(ask.reason).slice(0, 300) : null, summary: ask.summary ? String(ask.summary).slice(0, 300) : made.summary, undoes: old?.seq ?? null };
    // A save that raced with another is planned again, against the newer records.
    const seq = await store.write(change, made.writes.map((w) => ({ type: w.type, row: { ...w.after, updated_at: at } })));
    if (seq) return { seq, summary: change.summary, rows: made.writes.map((w) => ({ type: w.type, row: { ...w.after, updated_at: at } })), names: made.names };
    if (tries > 4) refuse("busy", "Something else saved at the same moment. Try again.");
  }
}
