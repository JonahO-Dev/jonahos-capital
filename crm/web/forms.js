// Forms are built from the record definitions, so a new field appears everywhere at once.
import { AHEAD, STAGES, TYPES, plain, say, squash } from "../shared/model.js";
import { GUIDE, buildSet, standIn, upcoming } from "../shared/prep.js";
import { keyOf } from "../shared/prep-rules.js";
import { answers, applicationFor, cameFrom, findFirms, mainCycle, nextMessage, roleName, sequences, source } from "../shared/views.js";
import { chatOn, movedTo, tell, theChat } from "../shared/relations.js";
import { date, html } from "./ui.js";

const F = (path, more) => {
  const [type, name] = path.split(".");
  return { ...TYPES[type].fields[name], from: type, ...more };
};
const add = (type, set, more) => ({ do: "add", type, set, ...more });
const stop = (message, field) => { throw Object.assign(new Error(message), { field }); };
const STATE = { invited: "Invited, no date yet", scheduled: "Planned", done: "It happened", canceled: "Canceled" };
// His own news that he may have shared in a message or a chat.
const shared = (label) => F("told.milestone", { label, need: false, some: (b) => b.all("milestone").filter((m) => m.state === "open").map((m) => m.id) }), hasNews = (b) => b.all("milestone").some((m) => m.state === "open");
// The messages one person was sent, newest first, for choosing what a reply or chat belongs to.
const messages = (b, person, fits = () => true) => (person ? [...b.where("attempt", "person", person)].filter(fits).sort((x, y) => y.day.localeCompare(x.day)).map((a) => [a.id, `${say(a.step, "attempt")}, ${date(a.day, "2000-01-01")}, ${say(a.route).toLowerCase()}`]) : []);
const NOT_SURE = ["?", "Not sure"];

// "tune" keeps a form in step with what is typed: it hides what does not apply and fills in
// a likely answer. "f.first" is false once he has changed that field himself.

// Everyday entries. Each one may save several linked records in a single step.
export const QUICK = {
  step: {
    say: "Application step", about: "Submitted, assessment, interview, offer or rejection",
    fields: { role: F("application.role", { need: true }), stage: F("stage.stage", { values: TYPES.stage.fields.stage.values.filter((v) => !["accepted", "declined"].includes(v)) }), round: F("stage.round"), day: F("stage.day"), at: F("stage.at"), state: F("stage.state", { label: "Where it stands", need: false, words: STATE }), note: F("stage.note") },
    tune: (f, { today }) => {
      const ahead = AHEAD.includes(f.get("stage")), interview = f.get("stage") === "interview", test = ahead && !interview;
      f.show("round", interview);
      f.show("at", ahead);
      f.show("state", ahead);
      // An interview in the past is never assumed to have happened.
      if (ahead) f.guess("state", !interview || f.get("day") >= today ? "scheduled" : "");
      f.label("day", test && f.get("state") === "scheduled" ? "Deadline" : "Date");
      f.label("at", test ? "Time it is due, on your clock" : "Time");
    },
    make: (v, { b }) => {
      const app = applicationFor(b, v.role), ahead = AHEAD.includes(v.stage);
      if (ahead && !v.state) stop("Say whether it happened.", "state");
      const step = { stage: v.stage, round: v.stage === "interview" ? v.round : null, day: v.day, at: ahead ? v.at : null, note: v.note, certainty: "confirmed", state: ahead ? v.state : "done" };
      return app ? [add("stage", { application: app.id, ...step })] : [add("application", { role: v.role, route: "unknown" }, { as: "app" }), add("stage", { application: "@app", ...step })];
    },
  },
  chat: {
    say: "Conversation", about: "A call, coffee or meeting, past or planned",
    fields: { person: F("meeting_person.person"), day: F("meeting.day"), at: F("meeting.at"), state: F("meeting.state", { label: "Where it stands", words: STATE }), purpose: F("meeting.purpose"), came_from: F("meeting.came_from", { label: "What led to it" }), attempt: F("meeting.attempt", { label: "Which message led to it", choose: true }), body: F("note.body", { label: "What you talked about", need: false }), next: F("person.next"), next_day: F("person.next_day"),
      advice: F("note.body", { label: "Advice they gave", need: false, max: 2000, more: "Add advice, promises, introductions and more" }), remember: F("note.body", { label: "A personal detail to remember", need: false, max: 1000, more: true }), mine: F("promise.what", { label: "You promised", need: false, more: true }), mine_by: F("promise.follow_day", { label: "By when", more: true }), theirs: F("promise.what", { label: "They promised", need: false, more: true }), theirs_by: F("promise.follow_day", { label: "Look at it again on", more: true }), met: F("intro.other_name", { label: "They pointed you to", more: true }), met_how: F("intro.state", { label: "How", need: false, values: ["named", "offered", "made"], more: true }), asked: F("note.body", { label: "A question you asked them", need: false, max: 600, more: true }), bring: F("note.body", { label: "Bring up next time", need: false, max: 600, more: true }), place: F("meeting.place", { more: true }), news: { ...shared("Which of your news you shared"), more: true }, thanked: F("meeting.thanked", { label: "You already thanked them", more: true }) },
    tune: (f, { b, today }) => {
      const person = f.get("person"), day = f.get("day") || today;
      f.guess("state", day > today ? "scheduled" : "done");
      const done = f.get("state") === "done", was = person && chatOn(b, person, day, f.get("state"));
      f.label("body", done ? "What you talked about" : "What you want to talk about");
      for (const k of ["advice", "remember", "mine", "mine_by", "theirs", "theirs_by", "met", "met_how", "asked", "thanked"]) f.show(k, done);
      f.show("news", done && hasNews(b));
      f.note(!was ? "" : was.state === "done" ? `A chat on ${date(was.day)} is saved already. This adds to it.` : f.get("state") === "scheduled" ? "This chat is planned already. This adds to it." : `You planned this chat for ${date(was.day)}. Saving completes it.`);
      const likely = was ? was : person ? source(b, person, day) : {};
      if (f.changed !== "came_from") f.guess("came_from", likely.came_from ?? "");
      const from = f.get("came_from"), list = ["email", "linkedin"].includes(from) ? messages(b, person, (a) => cameFrom(a) === from) : [];
      f.options("attempt", list.length ? [["", "Choose one"], ...list, NOT_SURE] : []);
      f.show("attempt", list.length > 0);
      if (list.length) f.guess("attempt", from === likely.came_from ? likely.attempt : "");
    },
    make: (v, { b }) => {
      const p = b.get("person", v.person), from = ["email", "linkedin"].includes(v.came_from), was = chatOn(b, v.person, v.day, v.state);
      if (!was && from && !v.attempt && messages(b, v.person, (a) => cameFrom(a) === v.came_from).length) stop("Choose the message that led to it, or Not sure.", "attempt");
      if (v.state === "done" && v.at && Date.parse(v.at) > Date.now()) stop("That time is still ahead. Save it as planned.", "state");
      if (v.mine_by && !v.mine) stop("Say what you promised.", "mine");
      if (v.theirs_by && !v.theirs) stop("Say what they promised.", "theirs");
      // A chat he planned is completed. It is never saved a second time.
      const chat = theChat(b, v.person, { day: v.day, at: v.at, state: v.state, place: v.place, purpose: v.purpose, came_from: v.came_from, attempt: from && v.attempt !== "?" ? v.attempt : null, thanked: v.thanked ? 1 : undefined }), note = (kind, body) => body && add("note", { kind, body, day: v.day, person: v.person, firm: p?.firm, meeting: chat.ref });
      const promise = (who, what, by) => what && add("promise", { person: v.person, who, what, day: v.day, follow_day: by, state: "open" }), other = v.met && b.all("person").filter((x) => plain(x.name) === plain(v.met)), next = { ...(v.next && { next: v.next }), ...(v.next_day && { next_day: v.next_day }) };
      return [
        ...chat.changes,
        // What he plans to talk about is not yet a conversation.
        note(v.state === "done" ? "conversation" : "next", v.body), note("advice", v.advice), note("personal", v.remember), note("asked", v.asked), note("next", v.bring),
        promise("me", v.mine, v.mine_by), promise("them", v.theirs, v.theirs_by),
        v.met && add("intro", { giver: v.person, other: other.length === 1 ? other[0].id : null, other_name: other.length === 1 ? null : v.met, state: v.met_how ?? "named", day: v.day, ...(v.met_how === "made" && { made_day: v.day }) }),
        v.news && tell(b, v.news, v.person, { state: "told", day: v.day }),
        Object.keys(next).length > 0 && { do: "edit", type: "person", id: v.person, version: p.version, set: next },
      ].filter(Boolean);
    },
  },
  sent: {
    say: "Message you sent", about: "A first email, a follow-up or a LinkedIn note",
    fields: { person: F("attempt.person"), day: F("attempt.day"), channel: F("attempt.channel"), step: F("attempt.step"), follows: F("attempt.follows", { label: "Which message it follows", choose: true }), route: F("attempt.route"), cycle: F("attempt.cycle"), hook: F("attempt.hook"), news: shared("Which of your news you shared") },
    tune: (f, { b, today }) => {
      f.show("news", hasNews(b));
      const person = f.get("person"), next = person ? nextMessage(b, person, today) : {}, follow = f.get("step") === "follow_up", list = follow ? messages(b, person, (a) => a.channel === f.get("channel")) : [];
      f.guess("cycle", next.cycle ?? mainCycle(b)?.id ?? "");
      f.options("follows", list.length ? [["", "Choose one"], ...list, NOT_SURE] : []);
      f.show("follows", list.length > 0);
      if (list.length) f.guess("follows", next.follows ?? (sequences(b, person).list.length === 1 ? list[0][0] : ""));
      // A follow-up keeps the origin of what it follows. Someone he already knows is not cold.
      const kept = (follow && sequences(b, person).of(f.get("follows"))?.route) || next.route;
      if (kept) f.guess("route", kept);
    },
    make: ({ news, ...v }, { b }) => {
      const list = v.step === "follow_up" ? messages(b, v.person, (a) => a.channel === v.channel) : [];
      if (list.length && !v.follows) stop("Choose the message it follows, or Not sure.", "follows");
      return [add("attempt", { ...v, follows: list.length && v.follows !== "?" ? v.follows : null, delivery: "sent" }), ...(news ? [tell(b, news, v.person, { state: "told", day: v.day })] : [])];
    },
  },
  reply: {
    say: "Reply you got", about: "A personal answer, an automatic one or a bounce",
    fields: { person: F("reply.person"), day: F("reply.day"), attempt: F("reply.attempt", { label: "Which message they answered", choose: true }), kind: F("reply.kind"), note: F("reply.note", { label: "What they said" }) },
    tune: (f, { b, today }) => {
      const person = f.get("person"), list = messages(b, person);
      f.options("attempt", list.length ? [["", "Choose one"], ...list, NOT_SURE] : []);
      f.show("attempt", list.length > 0);
      if (list.length) f.guess("attempt", answers(b, person, f.get("day") || today) ?? "");
    },
    make: (v, { b }) => {
      if (!v.attempt && messages(b, v.person).length) stop("Choose the message they answered, or Not sure.", "attempt");
      return [add("reply", { ...v, attempt: v.attempt === "?" ? null : v.attempt })];
    },
  },
  note: {
    say: "Note", about: "Advice, a detail worth keeping, or a question you asked",
    fields: { person: F("note.person"), firm: F("note.firm"), kind: F("note.kind"), day: F("note.day"), body: F("note.body") },
    make: (v, { b }) => [add("note", { ...v, firm: v.firm ?? b.get("person", v.person)?.firm })],
  },
  promise: {
    say: "Promise", about: "What you or someone else said they would do",
    fields: { person: F("promise.person"), who: F("promise.who"), what: F("promise.what"), day: F("promise.day"), follow_day: F("promise.follow_day") },
    make: (v) => [add("promise", { ...v, state: "open" })],
  },
  task: {
    say: "Task", about: "Something to do, with or without a date",
    fields: { name: F("task.name"), due_day: F("task.due_day"), due_at: F("task.due_at"), kind: F("task.kind"), level: F("task.level"), person: F("task.person", { label: "Person it is about" }), role: F("task.role", { label: "Role it is about" }), detail: F("task.detail") },
    make: (v, { b }) => [add("task", { ...v, application: v.role ? applicationFor(b, v.role)?.id ?? null : null, state: "open" })],
  },
  person: {
    say: "Contact", about: "Someone new",
    fields: { name: F("person.name"), firm: F("person.firm"), title: F("person.title"), office: F("person.office"), seniority: F("person.seniority"), origin: F("person.origin"), connection: F("person.connection"), email: F("contact.value", { label: "Email", need: false }), linkedin: F("contact.value", { label: "LinkedIn", need: false }) },
    make: ({ email, linkedin, ...v }) => [add("person", { ...v, strength: "prospect", contact: "open" }, { as: "person" }), ...[["email", email], ["linkedin", linkedin]].filter(([, x]) => x).map(([kind, value]) => add("contact", { person: "@person", kind, value, status: "unverified" }))],
  },
  role: {
    say: "Role", about: "A job or program you might apply to",
    fields: { firm: F("role.firm"), name: F("role.name"), cycle: F("role.cycle"), office: F("role.office"), team: F("role.team"), requisition: F("role.requisition"), deadline: F("role_date.day", { label: "Deadline", need: false }), certainty: F("role_date.certainty", { label: "How sure is the deadline?", need: false }), eligible: F("role.eligible"), fit: F("role.fit"), url: F("role.url") },
    make: ({ deadline, certainty, ...v }) => [add("role", { ...v, kind: "job" }, { as: "role" }), ...(deadline ? [add("role_date", { role: "@role", kind: "deadline", day: deadline, certainty: certainty ?? "reported" })] : [])],
  },
  moment: {
    say: "Something new with someone", about: "A promotion, a deal, or a day to remember",
    fields: { person: F("moment.person"), firm: F("moment.firm", { label: "Or the organization it is about" }), kind: F("moment.kind", { values: ["promoted", "deal", "firm", "personal", "date"], words: { firm: "News at an organization" } }), what: F("moment.what"), day: F("moment.day"), yearly: F("moment.yearly"), url: F("moment.url") },
    make: (v) => { if (!v.person && !v.firm) stop("Choose the person or the organization it is about.", "person"); return [add("moment", { ...v, firm: v.person ? null : v.firm, certainty: v.url ? "confirmed" : "reported" })]; },
  },
  moved: {
    say: "Someone changed jobs", about: "Keeps the old job in their history and marks the old address",
    fields: { person: F("keep.person"), firm: F("person.firm", { label: "New organization", need: true }), title: F("person.title", { label: "New title" }), day: F("moment.day", { label: "Since when" }), url: F("moment.url") },
    make: (v, { b }) => movedTo(b, b.get("person", v.person), { firm: v.firm, title: v.title, day: v.day, link: v.url, name: v.typed?.firm }),
  },
  milestone: {
    say: "Your own news", about: "Something to tell the people who helped you",
    fields: { name: F("milestone.name"), day: F("milestone.day"), line: F("milestone.line"), application: F("milestone.application", { label: "Application it is about" }) },
    make: (v) => [add("milestone", { ...v, state: "open" })],
  },
  tell: {
    say: "Someone who heard your news", about: "Adds them to the list of who knows", aside: true,
    fields: { person: F("told.person"), day: F("told.day", { label: "When you told them" }) },
    make: (v, { b }, given) => [tell(b, given.milestone, v.person, { state: "told", day: v.day })],
  },
  firm: { say: "Organization", about: "An organization you want to track", fields: { name: F("firm.name"), kind: F("firm.kind"), tier: F("firm.tier"), cap: F("firm.cap"), notes: F("firm.notes") }, make: (v) => [add("firm", v)] },
};
// Entries that belong to Prep. A real interview must have taken place before it can be written down.
const past = (b) => b.all("stage").filter((s) => ["interview", "case", "assessment"].includes(s.stage) && s.state === "done" && !b.where("round", "stage", s.id).length).sort((x, y) => y.day.localeCompare(x.day));
const YOURS = "Written down by you on the website";
export const PREPARE = {
  debrief: {
    say: "Interview debrief", about: "What happened in an interview that has taken place",
    fields: { stage: F("round.stage", { some: (b) => past(b).map((s) => s.id) }), format: F("round.format"), minutes: F("round.minutes"), record: F("round.record", { label: "What do you have from it?" }), covered: F("round.covered"), felt: F("round.felt"), felt_note: F("round.felt_note"), learned: F("round.learned"), gaps: F("round.gaps", { label: "What you do not remember" }) },
    make: (v, { b }) => { const s = b.get("stage", v.stage) ?? stop("Choose the interview. If it is not listed, log it on its role first, as something that happened.", "stage"), chat = b.where("meeting", "application", s.application).find((m) => m.day === s.day && m.purpose === "interview" && m.state === "done"), [todo] = b.where("assignment", "about", `debrief|${s.id}`); return [add("round", { ...v, application: s.application, meeting: chat?.id ?? null, source: YOURS }, { as: "round" }), ...(todo?.state === "open" ? [{ do: "edit", type: "assignment", id: todo.id, version: todo.version, set: { state: "done" } }] : [])]; },
  },
  asked: {
    say: "A question they asked", about: "Only what was really asked in this interview",
    fields: { words: F("answer.words", { label: "The question, as you remember it", as: "long", need: true }), wording: F("answer.wording", { need: true }), topic: F("drill.topic"), kind: F("drill.kind"), result: F("answer.result", { need: true }), said: F("answer.said"), fix: F("answer.fix"), better: F("answer.better") },
    make: (v, { b }, given) => {
      const r = b.get("round", given.round), day = b.get("stage", r?.stage)?.day, only = v.wording === "subject", used = b.where("answer", "round", r.id), known = only ? standIn(b.all("drill"), v.topic, new Set(used.map((x) => x.drill))) : b.all("drill").find((d) => d.key === keyOf(v.words)), turn = b.where("answer", "round", r.id).length + 1;
      return [...(known ? [] : [add("drill", { text: only ? `Explain ${b.get("topic", v.topic).name.toLowerCase()} as you would in an interview.` : v.words, topic: v.topic, kind: v.kind, origin: only ? "prepared" : "interview", state: "active", source: YOURS }, { as: "drill" })]), add("answer", { drill: known?.id ?? "@drill", round: r.id, day, turn, wording: v.wording, words: v.words, result: v.result, said: v.said, fix: v.fix, better: v.better, help: "alone", certainty: "reported", source: YOURS })];
    },
  },
  feedback: {
    say: "Feedback", about: "What the interviewer said, or your own view of it",
    fields: { grader: F("review.grader", { label: "Whose view is it?", values: ["interviewer", "me"] }), words: F("review.words", { label: "What was said", need: true }), certainty: F("review.certainty", { label: "Is this word for word?", values: ["confirmed", "reported"], words: { confirmed: "Yes, in these words", reported: "No, as I remember it" } }) },
    make: (v, s, given) => [add("review", { round: given.round, grader: v.grader, words: v.words, day: s.today, stands: "yes", certainty: v.certainty, source: YOURS })],
  },
  dispute: {
    say: "This mark is wrong", about: "The old mark stays in the history and stops counting",
    fields: { why: F("review.why", { label: "What is wrong with it?", need: true }), score: F("review.score", { label: "The right mark, 0 to 4" }) },
    make: (v, { b, today }, given) => { const r = b.get("review", given.review); return [{ do: "edit", type: "review", id: r.id, version: r.version, set: { stands: "disputed", why: v.why } }, ...(v.score === null ? [] : [add("review", { answer: r.answer, session: r.session, round: r.round, grader: "me", rubric: r.rubric, score: v.score, day: today, note: v.why, stands: "yes", certainty: "confirmed", source: YOURS })])]; },
  },
  mock: {
    say: "Mock interview", about: "The questions are picked from your own record",
    fields: { format: F("session.format"), minutes: F("session.minutes", { need: true }), application: F("session.application", { some: (b, today) => upcoming(b, today).map((u) => u.application) }), level: F("session.level"), style: F("session.style", { label: "Interviewer style, such as skeptical or friendly" }) },
    make: (v, { b, today }) => { const set = buildSet(b, today, { ...v, application: v.application ?? undefined, level: v.level ?? undefined }); if (!set.length) stop("No saved question fits that. Choose another format or more time.", "format"); return [add("session", { ...v, kind: "mock", state: "planned", day: today, partner: "claude", plan: set.map((x) => x.id).join(", "), rubric: GUIDE.name, source: "Set up on the website" })]; },
  },
};
// How someone was met is never assumed. Those choices start empty on purpose.
export const START = (today) => ({ day: today, state: "open", kind: "conversation", purpose: "networking", channel: "email", step: "", who: "them", level: "normal", eligible: "unclear", stage: "submitted" });
const KIND = { reply: "personal", task: "reminder", firm: "bank", moment: null };

const short = (s, n = 90) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const nameOf = (b, type, r) => (type === "moment" ? short(r.what) : type === "drill" ? short(r.text) : type === "stage" ? `${nameOf(b, "application", b.get("application", r.application) ?? {})}, ${r.round ? say(r.round) : STAGES[r.stage]?.say}, ${date(r.day, "2000-01-01")}` : type === "answer" ? short(b.get("drill", r.drill)?.text ?? r.id) : type === "round" ? nameOf(b, "stage", b.get("stage", r.stage) ?? {}) : type === "session" ? `${say(r.kind)}, ${say(r.format, "session").toLowerCase()}, ${date(r.day, "2000-01-01")}` : type === "review" ? `${say(r.grader)}, ${date(r.day, "2000-01-01")}` : type === "person" ? `${r.name}${r.firm ? `, ${b.get("firm", r.firm)?.name}` : ""}` : type === "role" ? `${roleName(b, r)}${r.office ? ` (${r.office})` : ""}` : type === "application" ? nameOf(b, "role", b.get("role", r.role)) : type === "attempt" ? `${say(r.step, "attempt")} to ${b.get("person", r.person)?.name ?? "someone"}, ${date(r.day, "2000-01-01")}` : r.name ?? r.prompt ?? r.body ?? `${say(type)}, ${r.day ?? r.id}`);
const localTime = (at) => (at ? new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "");

function input(name, f, value, b) {
  const base = html`name="${name}" id="f-${name}" ${f.need && html`required`}`;
  if (f.as === "long") return html`<textarea ${base} rows="${f.more ? 2 : 4}" maxlength="${f.max}">${value}</textarea>`;
  if (f.as === "pick") return html`<select ${base}>${!f.need ? html`<option value=""></option>` : !value && html`<option value="">Choose one</option>`}${f.values.map((v) => html`<option value="${v}" ${v === value && html`selected`}>${f.words?.[v] ?? (f.from === "stage" && STAGES[v] ? STAGES[v].say : say(v, f.from))}</option>`)}</select>`;
  if (f.as === "yes") return html`<input type="checkbox" ${base} ${value && html`checked`}>`;
  if (f.as === "link") {
    if (f.choose) return html`<select ${base}></select>`;
    const list = b.all(f.to).filter((r) => !f.only || f.only.includes(r.id) || r.id === value).map((r) => [r.id, nameOf(b, f.to, r)]).sort((x, y) => x[1].localeCompare(y[1]));
    // Typing a new organization name adds the organization in the same save.
    if (f.to === "firm") return html`<input ${base} list="l-${name}" value="${value && b.get("firm", value)?.name}" autocomplete="off" maxlength="120"><datalist id="l-${name}">${list.map(([, n]) => html`<option value="${n}"></option>`)}</datalist>`;
    // Hundreds of names need typing, not scrolling. Each option remembers its record.
    if (list.length > 60) { const seen = new Set(), named = list.map(([id, n]) => { const w = seen.has(n) ? `${n} (${id})` : n; seen.add(n); return [id, w]; }); return html`<input ${base} list="l-${name}" data-saved value="${named.find(([id]) => id === value)?.[1]}" placeholder="Type a name" autocomplete="off"><datalist id="l-${name}">${named.map(([id, n]) => html`<option value="${n}" data-id="${id}"></option>`)}</datalist>`; }
    return html`<select ${base}><option value="">${f.need && "Choose one"}</option>${list.map(([id, n]) => html`<option value="${id}" ${id === value && html`selected`}>${n.length > 90 ? n.slice(0, 89) + "…" : n}</option>`)}</select>`;
  }
  const kind = { date: "date", time: "time", num: "number" }[f.as] ?? (f.web ? "url" : "text");
  return html`<input type="${kind}" ${base} value="${f.as === "time" ? localTime(value) : value}" ${f.as === "num" && html`min="${f.min}" max="${f.max}"`} ${f.max && f.as === "text" && html`maxlength="${f.max}"`}>`;
}
// What a box holds: its text, or the record behind a name picked from the list.
const held = (box) => (box?.dataset.saved === undefined ? box?.value ?? "" : [...box.list.options].find((o) => o.value === box.value)?.dataset.id ?? "");
const field = (values, b) => ([k, f]) => html`<label class="${["long"].includes(f.as) || k === "name" || k === "what" ? "wide" : ""}" for="f-${k}"><span><b>${f.label === "Firm" ? "Organization" : f.label}</b>${!f.need && f.as !== "yes" && html` <i>optional</i>`}</span>${input(k, f, values[k], b)}</label>`;
// Fields that are rarely needed wait behind one line, so the form stays short.
export const form = (fields, values, b, { save = "Save", extra } = {}) => { const all = Object.entries(fields), rare = all.filter(([, f]) => f.more); return html`<form data-form novalidate><p class="hint" data-note hidden></p><div class="fields">${all.filter(([, f]) => !f.more).map(field(values, b))}</div>${rare.length > 0 && html`<details class="rare"><summary>${rare[0][1].more}</summary><div class="fields">${rare.map(field(values, b))}</div></details>`}<p class="bad" role="alert"></p><div class="tools"><button class="btn main">${save}</button><button type="button" class="btn" data-do="back">Cancel</button>${extra}</div></form>`; };

// Runs a form's "tune" now and after every change.
export function tuner(el, tune, s, start) {
  const box = (k) => el.querySelector(`[name="${k}"]`), mine = new Set(Object.keys(start).filter((k) => start[k] !== undefined && start[k] !== null && start[k] !== "" && start[k] !== START(s.today)[k]));
  const f = {
    changed: null, get: (k) => held(box(k)),
    show: (k, on) => { const label = box(k).closest("label"); label.hidden = !on; box(k).disabled = !on; },
    // A field he has touched, or that the page already knew, is left alone.
    guess: (k, v) => { if (!mine.has(k)) box(k).value = v ?? ""; },
    label: (k, words) => { box(k).closest("label").querySelector("b").textContent = words; },
    note: (words) => { const el2 = el.querySelector("[data-note]"); el2.textContent = words; el2.hidden = !words; },
    options: (k, list) => { const now = box(k).value; box(k).innerHTML = ""; for (const [v, w] of list) box(k).add(new Option(w, v)); if (list.some(([v]) => v === now)) box(k).value = now; },
  };
  const run = (name) => { f.changed = name; if (name) mine.add(name); if (name === "person") for (const k of ["attempt", "follows", "came_from"]) mine.delete(k); tune(f, s); };
  el.addEventListener("change", (e) => e.target.name && run(e.target.name));
  run(null);
}

// Reads a form back into values, adding an organization that does not exist yet.
export function values(el, fields, b, start = {}) {
  const out = {}, before = [], data = new FormData(el);
  for (const [k, f] of Object.entries(fields)) {
    let v = f.as === "yes" ? data.has(k) : (data.get(k) ?? "").toString().trim() || null;
    if (f.as === "time") {
      // An untouched time stays the exact moment it was, even if he has changed time zones since.
      if (start[k] && v === localTime(start[k]) && out[f.on] === start[f.on]) v = start[k];
      else if (v && !out[f.on]) stop("Add the date for that time.", f.on);
      else v = v ? new Date(`${out[f.on]}T${v}`).toISOString().slice(0, 19) + "Z" : null;
    }
    const picked = el.querySelector(`[name="${k}"][data-saved]`);
    if (picked && v) v = held(picked) || stop(`${f.label}: pick a saved name from the list.`, k);
    if (f.as === "num" && v !== null) v = Number(v);
    if (f.as === "yes") v = v ? 1 : 0;
    if (f.as === "link" && f.to === "firm" && v) {
      // "JPMorgan" and "J.P. Morgan" are one firm, and so is any other name saved for it.
      const known = b.all("firm").find((x) => x.name === v) ?? b.all("firm").find((x) => [x.name, ...(x.aliases ?? "").split(",")].some((n) => squash(n) === squash(v))), near = known ? [] : findFirms(b.all("firm"), v);
      if (near.length && !el.sure) throw Object.assign(new Error(`Did you mean ${near.map((x) => x.name).slice(0, 3).join(" or ")}? Pick it from the list, or save again to add ${v} as a new organization.`), { code: "twin", field: k });
      if (!known && !before.length) before.push(add("firm", { name: v }, { as: "firm", sure: !!el.sure }));
      if (!known) Object.defineProperty(out, "typed", { value: { [k]: v } });
      v = known?.id ?? "@firm";
    }
    if (f.need && (v === null || v === "")) throw Object.assign(new Error(`${f.label} is required.`), { field: k });
    out[k] = v;
  }
  return { out, before };
}
// An untouched form is not a change. A field that only opens with a list from the records gets it here.
export const listing = (fields, b, today) => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.some ? { ...f, only: f.some(b, today) } : f]));
export const quickStart = (name, today, given) => ({ ...START(today), ...(Object.hasOwn(KIND, name) && { kind: KIND[name] }), ...given });
export const editable = (type) => Object.fromEntries(Object.entries(TYPES[type].fields).filter(([k, f]) => !f.kept && !f.hide && k !== "source").map(([k, f]) => [k, { ...f, from: type }]));
export { nameOf };
