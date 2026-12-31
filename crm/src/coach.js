// What the assistants can do for interview preparation. They ask, listen and judge in the chat, on the
// plan he already has. The CRM only picks what to practice, keeps the record and works out what is next.
// It never calls an AI service.
import { MARKS, MISTAKES, PREP, STAGES, TRACKS, TYPES, plain, say } from "../shared/model.js";
import { briefing, buildSet, covering, dueNow, fit, GUIDE, LEAST, minutesOf, mistakes, prepFeed, progressOf, queue, readiness, rounds, SCORES, sessionView, settling, share, standIn, stories, topics, upcoming, wasAsked, weakest } from "../shared/prep.js";
import { keyOf, slug } from "../shared/prep-rules.js";
import { Refusal, isDay } from "../shared/rules.js";
import { book, matchFirms, roleName, shortDate } from "../shared/views.js";
import { chosen, commit, practising, some } from "./store.js";

const clip = (s, n = 400) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s), no = (message) => { throw new Refusal("value", message); };
const BASE = ["firm", "role", "application", "stage", "cycle", "assessment", "assessment_use"], LIGHT = { light: true };
const add = (type, set, more) => ({ do: "add", type, set, ...more }), edit = (type, r, set) => ({ do: "edit", type, id: r.id, version: r.version, set });
const hash = async (x) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(x)))), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
const names = (b, id) => b.get("topic", id)?.name ?? null;

const light = async (db, zone) => book({ ...(await some(db, BASE, LIGHT)), meeting: [], meeting_person: [], person: [], ...(await practising(db)) }, zone);
// Enough to know which interview and which topic he means, without reading any answers.
const outline = async (db, zone) => book({ meeting: [], meeting_person: [], person: [], ...(await some(db, [...BASE, "topic", "process", "assignment"], LIGHT)) }, zone);
// The full wording of a few questions, for the one who asks them.
const worded = async (db, ids) => { const { drill = [] } = ids.length ? await chosen(db, [["drill", "id IN (SELECT value FROM json_each(?))", JSON.stringify(ids)]]) : {}; return new Map(drill.map((d) => [d.id, d])); };
const asks = (b, set, full, answers = true) => set.map((x) => { const d = full.get(x.id); return { question: x.id, text: d?.text, topic: x.topic, kind: d?.kind, difficulty: d?.level, minutes: x.minutes, why_now: x.why, ...(answers && { good_answer_covers: d?.points, model_answer: clip(d?.model, 1500) }), ...(wasAsked(b, x.id) && { asked_in_a_real_interview: true }) }; });

// Which application he means. Two that fit are his to choose between.
function which(b, a, today, { any } = {}) {
  if (/^A\d{4,}$/.test(a.application ?? "")) return b.get("application", a.application) ?? no("That application is not in the CRM.");
  if (!a.firm) return null;
  const hits = matchFirms(b.all("firm"), a.firm), at = new Set((hits.filter((h) => h.how === "sure").length ? hits.filter((h) => h.how === "sure") : hits).map((h) => h.firm.id)); if (!at.size) no(`${a.firm} is not in the CRM.`);
  let apps = b.all("application").filter((x) => at.has(b.get("role", x.role)?.firm));
  const seen = apps.filter((x) => upcoming(b, today).some((u) => u.application === x.id)); if (seen.length && !any) apps = seen;
  if (a.role) { const words = plain(a.role).split(" "), near = apps.filter((x) => words.every((w) => plain(`${b.get("role", x.role)?.name} ${b.get("role", x.role)?.team ?? ""}`).includes(w))); if (near.length) apps = near; }
  if (apps.length === 1) return apps[0];
  if (!apps.length) no(`No application at ${a.firm} has an interview saved. Log the interview first with crm_log, or pass the application's number.`);
  no(`More than one application at ${a.firm} fits. Ask the owner which one, then pass its number: ${apps.slice(0, 8).map((x) => `${x.id} ${b.get("role", x.role)?.name}`).join("; ")}.`);
}

// The day's list ------------------------------------------------------------
async function overview(db, a, ctx) {
  if (a.since === ctx.rev && a.day === ctx.today) return { ...ctx.as_of, unchanged: true };
  const x = await ctx.once("prep", async () => {
    const b = await light(db, ctx.zone), t = ctx.today, f = prepFeed(b, t), list = queue(b, t).slice(0, 24), full = await worded(db, list.map((q) => q.id));
    return { items: f.items.slice(0, 20), due: f.due, list: list.map((q) => ({ question: q.id, text: clip(full.get(q.id)?.text, 220), topic: q.topic, minutes: q.minutes, why: q.why })),
      interviews: upcoming(b, t).slice(0, 6).map((u) => ({ application: u.application, firm: u.firm_name, role: u.name, kind: say(u.track, "process"), status: u.say, day: u.next?.day ?? null, plan_saved: !!u.plan, ready: ((r) => `${r.label}. ${r.say}`)(readiness(b, u.application, t)) })),
      weak: weakest(b, t, { n: 6 }).map((w) => ({ topic: w.key, name: w.name, standing: w.say, why: w.why })), open_mistakes: mistakes(b, t).filter((m) => m.state !== "fixed").slice(0, 6).map((m) => ({ mistake: m.id, what: m.m.what, topic: m.topic_name, why: m.why, to_fix: m.need })), stories_missing: covering(b, t).filter((c) => !c.ready.length && c.wanted.length).map((c) => c.name).slice(0, 8) };
  });
  const minutes = Math.min(120, Math.max(5, +a.minutes || 20)), set = fit(x.list, minutes);
  return { ...ctx.as_of, interviews: x.interviews, due_now: x.due, practice_now: { minutes: set.reduce((n, q) => n + q.minutes, 0), questions: set, start_with: "crm_practice" }, weak_topics: x.weak, open_mistakes: x.open_mistakes, stories_missing: x.stories_missing, items: x.items,
    how_to_use: "Give the owner two or three lines at most: the next interview, what is due and one weakness. Each item's id stays the same. When he puts one off, call crm_prep_save with kind later." };
}

// One interview -------------------------------------------------------------
async function brief(db, a, ctx) {
  const first = await light(db, ctx.zone), app = which(first, a, ctx.today) ?? no("Name the firm, or pass the application's number."), role = first.get("role", app.role), firm = role.firm, here = "SELECT id FROM people WHERE firm = ?";
  const more = await chosen(db, [["person", "firm = ?", firm], ["note", "firm = ?", firm], ["note", `person IN (${here})`, firm], ["meeting", "application = ?", app.id], ["meeting_person", "meeting IN (SELECT id FROM meetings WHERE application = ?)", app.id], ["fact", "firm = ?", firm], ["process", "application = ?", app.id], ["round", "application = ?", app.id], ["answer", "round IN (SELECT id FROM rounds WHERE application = ?)", app.id], ["review", "round IN (SELECT id FROM rounds WHERE application = ?)", app.id], ["review", "answer IN (SELECT id FROM answers WHERE round IN (SELECT id FROM rounds WHERE application = ?))", app.id], ["stage", "application = ?", app.id]]);
  const rows = Object.fromEntries([...BASE, ...PREP].map((t) => [t, first.all(t)])), over = (t, list) => { const ids = new Set(list.map((r) => r.id)); rows[t] = [...(rows[t] ?? []).filter((r) => !ids.has(r.id)), ...list]; };
  for (const t of ["person", "note", "meeting", "meeting_person", "review"]) rows[t] = more[t]; for (const t of ["fact", "process", "round", "stage"]) over(t, more[t]);
  // An answer keeps the mark the database picked for it.
  over("answer", more.answer.map((r) => ({ ...r, mark: first.get("answer", r.id)?.mark ?? null, marked_by: first.get("answer", r.id)?.marked_by ?? null })));
  const b = book(rows, ctx.zone), x = briefing(b, app.id, ctx.today), told = x.stories.slice(0, 6), full = await worded(db, [...new Set([...x.past.flatMap((r) => r.answers.map((t) => t.drill.id)), ...x.practice.slice(0, 8).map((q) => q.id)])]), { story = [] } = told.length ? await chosen(db, [["story", "id IN (SELECT value FROM json_each(?))", JSON.stringify(told.map((s) => s.id))]]) : {};
  return { ...ctx.as_of, application: app.id, firm: x.firm.name, role: x.role.name, group: x.role.team, kind: say(x.track, "process"), kind_is: x.known ? "saved" : "a guess from the role's name", what_it_tests: x.about, next_round: x.status, days_left: x.days,
    format: x.plan?.format, known_about_next: x.plan?.next, focus: x.focus, already_discussed: x.avoid, questions_to_ask: x.ask, questions_already_asked_here: x.asked.slice(0, 12).map((s) => clip(s, 300)),
    rounds_so_far: x.past.map((r) => ({ debrief: r.id, what: r.what, day: r.day, with: r.with.map((p) => [p.name, p.title].filter(Boolean).join(", ")), covered: clip(r.r.covered, 900), felt: r.r.felt && say(r.r.felt), in_his_words: r.r.felt_note, take_from_it: clip(r.r.learned, 700), questions: r.answers.map((t) => ({ ...(t.asked ? { question: t.drill.id, asked: t.a.words ?? full.get(t.drill.id)?.text } : { came_up: t.a.words, practice_with: t.drill.id }), wording: say(t.a.wording, "answer"), went: t.score !== null ? SCORES[t.score] : t.a.result && t.a.result !== "unclear" ? say(t.a.result, "answer") : "Not known", judged_by: t.by && say(t.by) })), feedback: r.feedback.map((f) => ({ by: say(f.grader), said: clip(f.words ?? f.note, 700) })), missing: r.r.gaps, came_of_it: r.outcome })),
    people: x.people.slice(0, 10).map((p) => ({ record: p.p.id, name: p.p.name, title: p.p.title, interviewer: p.interviewer || null, said: p.said.slice(0, 3).map((n) => `${n.day ? shortDate(n.day) + ": " : ""}${clip(n.body, 420)}`) })),
    research: x.facts.slice(0, 14).map((f) => ({ kind: say(f.kind, "fact"), what: f.body, published: f.day, link: f.url, checked: f.checked_day, source: f.source, ...(f.stale && { check_again: true }) })),
    stories: told.map((s) => { const r = story.find((y) => y.id === s.id); return { story: s.id, name: s.s.name, from: s.s.place, state: say(s.s.state), shows: s.shows.map((y) => y.name), told_here_before: s.here ? `Yes, ${shortDate(s.here.day)}` : null, short: clip(r?.brief ?? r?.situation, 500), still_to_confirm: r?.confirm }; }),
    weak_topics: x.weak.map((w) => ({ topic: w.key, name: w.name, standing: w.say, why: w.why })), practice: asks(b, x.practice.slice(0, 8), full, false), readiness: { says: x.ready.label, counts: x.ready.say, means: x.ready.means }, missing: x.missing,
    how_to_use: "Say plainly what is missing. Never describe a prepared question as one that was asked, and never assume another round. Check news again before he relies on it, and save what you find with crm_prep_save." };
}

// Practice ------------------------------------------------------------------
const FORMATS = TYPES.session.fields.format.values;
async function practice(db, a, ctx) {
  const b = await light(db, ctx.zone), today = ctx.today;
  const give = async (session, set, more) => ({ ...ctx.as_of, session, ...more, minutes: set.reduce((n, x) => n + x.minutes, 0), questions: asks(b, set, await worded(db, set.map((x) => x.id))), marking: { guide: GUIDE.name, scale: GUIDE.scale, marks: GUIDE.marks, overall: GUIDE.overall }, mistake_kinds: Object.fromEntries(MISTAKES.map((k) => [k, say(k, "mistake")])),
    how_to_run: "Ask one question at a time, in your own voice, and wait for his answer. Never show what a good answer covers before he has tried. Ask why each assumption holds and add one follow-up. If he is stuck, offer a hint and count it. Then give the mark, one strength, one thing to fix and a better answer in words he would say. Keep correct content apart from good delivery. Save all of it once at the end with crm_practice_log. Your marks are an assistant's view, not an interviewer's." });
  if (a.session) {
    const { session: [s] = [] } = await chosen(db, [["session", "id = ?", a.session]]); if (!s) no("That session is not in the CRM.");
    if (s.state === "done") return { ...ctx.as_of, session: s.id, say: "That session is finished. Start a new one." };
    const now = new Map(queue(b, today).map((x) => [x.id, x])), set = (s.plan ?? "").split(",").map((x) => x.trim()).filter(Boolean).map((id) => { const d = b.get("drill", id); return d && (now.get(id) ?? { id, drill: d, minutes: minutesOf(d), topic: names(b, d.topic), why: "Planned for this session" }); }).filter(Boolean);
    return give(s.id, set, { format: say(s.format, "session"), kind: say(s.kind) });
  }
  const format = a.format ?? "mixed", minutes = Math.min(120, Math.max(3, +a.minutes || 15)), app = which(b, a, today), topic = a.topic ? topicOf(b, a.topic) : null;
  const set = buildSet(b, today, { format, minutes, application: app?.id, topic: topic?.id, level: a.difficulty }); if (!set.length) no("No saved question fits that. Add some with crm_prep_save, or choose another format.");
  const plan = set.map((x) => x.id).join(", "), kind = a.kind ?? "practice";
  const r = await commit(db, { request: "practice-" + (await hash([a, today, ctx.rev])), who: ctx.caller, day: today, reason: null, changes: [add("session", { kind, format, state: "planned", day: today, minutes, partner: ctx.caller, application: app?.id ?? null, level: a.difficulty ?? null, style: a.style ?? null, plan, rubric: GUIDE.name, source: a.source ? clip(a.source, 400) : null })] });
  return give(r.rows.find((x) => x.type === "session").row.id, set, { format: say(format, "session"), kind: say(kind), ...(app && { preparing_for: roleName(b, b.get("role", app.role)) }), ...(a.style && { interviewer_style: a.style }) });
}
function topicOf(b, words) {
  const all = b.all("topic"), key = slug(words), t = all.find((x) => x.key === key || x.id === words) ?? all.find((x) => plain(x.name) === plain(words)) ?? (all.filter((x) => plain(x.name).includes(plain(words))).length === 1 ? all.find((x) => plain(x.name).includes(plain(words))) : null);
  return t ?? no(`No topic is called ${words}. Use one of: ${all.map((x) => x.key).join(", ")}.`);
}
const whole = (v, lo, hi, what) => (v === undefined || v === null ? null : Number.isInteger(v) && v >= lo && v <= hi ? v : no(`${what}: use a whole number from ${lo} to ${hi}.`));

// One answer turned into records: the question if it is new, the answer, the mark and any mistake.
// Two mistakes in one answer are two mistakes. One mistake with two causes is one.
function pieces(b, all, x, i, { place, day, grader, real, source, bank, taken = new Set() }) {
  const out = [], q = `q${i}`, as = `a${i}`, only = real && x.wording === "subject", about = only && !x.question ? topicOf(b, x.topic ?? no("Give the topic that came up.")) : null;
  if (only && !(x.asked ?? x.text)) no("Say what came up, in a few words.");
  let drill = x.question ? all.drill.find((d) => d.id === x.question) ?? no(`${x.question} is not in the question bank.`) : only ? standIn(all.drill, about.id, taken) : x.text ? all.drill.find((d) => d.key === keyOf(x.text)) : no("Every answer needs its question's number, or the question's text."), link = drill?.id;
  if (!drill) { link = "@" + q; const t = topicOf(b, x.topic ?? no("A new question needs its topic.")); bank.set(link, t.id); out.push(add("drill", { text: only ? `Explain ${t.name.toLowerCase()} as you would in an interview.` : x.text, topic: t.id, kind: x.kind ?? (t.kind === "behavioral" ? "behavioral" : t.kind === "case" ? "case" : t.kind === "market" ? "market" : "technical"), level: whole(x.difficulty, 1, 4, "Difficulty"), minutes: null, points: clip(x.good_answer_covers, 2000), model: clip(x.model_answer, 4000), origin: real && !only ? "interview" : "prepared", state: "active", source }, { as: q, sure: true })); }
  const help = real ? "alone" : x.help ?? (x.hints ? "hint" : "alone"), topic = drill ? drill.topic : bank.get(link);
  out.push(add("answer", { drill: link, ...place, day, turn: i + 1, wording: real ? x.wording ?? "paraphrased" : null, words: real ? clip(x.asked ?? x.text, 600) : null, said: clip(x.said, 6000), result: real ? x.went ?? "unclear" : null, help, hints: whole(x.hints, 0, 20, "Hints"), confidence: whole(x.confidence, 1, 5, "Confidence"), seconds: whole(x.seconds, 1, 7200, "Seconds"), story: x.story ?? null, fix: clip(x.corrected, 2000), better: clip(x.better, 4000), next: clip(x.next, 300), certainty: "reported", source }, { as }));
  const score = whole(x.score, 0, 4, "The mark");
  if (score !== null) out.push(add("review", { answer: "@" + as, grader, rubric: GUIDE.name, ...Object.fromEntries(MARKS.map((k) => [k, whole(x.marks?.[k], 0, 4, say(k))])), score: help === "shown" ? Math.min(2, score) : score, day, note: clip(x.note, 400), words: clip(x.review, 4000), stands: "yes", certainty: real ? "inferred" : "reported", source }));
  (x.mistakes ?? []).forEach((m, j) => {
    const old = m.mistake ? all.mistake.find((y) => y.id === m.mistake) ?? no(`${m.mistake} is not in the mistake log.`) : all.mistake.find((y) => y.state !== "dropped" && plain(y.what) === plain(m.what));
    const kinds = [m.kind, ...(m.also ?? [])].filter(Boolean);
    if (!old) out.push(add("mistake", { what: clip(m.what ?? no("Say what went wrong."), 300), kind: kinds[0] ?? no("Choose the main cause of the mistake."), also: kinds.slice(1).join(", ") || null, topic, drill: link, round: real ? place.round : null, severity: whole(m.severity, 1, 3, "Severity") ?? 2, basis: m.said_by_jonah ? "reported" : "ai", day, fix: clip(m.corrected, 2000), next: clip(m.next, 300), state: "open", source }, { as: `m${i}_${j}` }));
    out.push(add("slip", { mistake: old?.id ?? `@m${i}_${j}`, answer: "@" + as }));
  });
  return out;
}
const bank = async (db) => some(db, ["drill", "mistake"], {});
async function log(db, a, ctx) {
  const list = a.answers ?? []; if (!list.length) no("There is nothing to save. Pass at least one answer."); if (list.length > 40) no("Save at most 40 answers at once.");
  const day = a.day ?? ctx.today; if (!isDay(day) || day > ctx.today) no("The day has to be today or earlier.");
  const b = await outline(db, ctx.zone), all = await bank(db), source = clip(a.source, 400), app = a.session ? null : which(b, a, ctx.today), { session: [s] = [] } = a.session ? await chosen(db, [["session", "id = ?", a.session]]) : {}; if (a.session && !s) no("That session is not in the CRM.");
  // The same results sent twice, by this assistant or another, are saved once.
  const mark = await hash([a.session ?? day, list.map((x) => [x.question ?? keyOf(x.text ?? ""), x.said ?? null, x.score ?? null, x.help ?? null])]), grader = a.graded_by ?? ctx.caller, changes = [];
  if (a.session && s.state === "done" && s.ref !== mark) no("That session is already saved. To add to it, leave the session out and it becomes a new one.");
  if (s) changes.push(...(s.state === "done" ? [] : [edit("session", s, { state: "done", day, spent: whole(a.minutes_spent, 1, 240, "Minutes"), note: clip(a.overall, 2000) })]));
  else changes.push(add("session", { kind: a.kind ?? "practice", format: a.format ?? "mixed", state: "done", day, spent: whole(a.minutes_spent, 1, 240, "Minutes"), partner: grader === "coach" || grader === "me" ? "alone" : grader, application: app?.id ?? null, rubric: GUIDE.name, note: clip(a.overall, 2000), ref: mark, source }, { as: "session" }));
  const place = { session: s?.id ?? "@session" }, made = new Map();
  list.forEach((x, i) => changes.push(...pieces(b, all, x, i, { place, day, grader, real: false, source, bank: made })));
  // The reference goes on last, once the session has its answers.
  if (s && s.state !== "done") changes[0].set.ref = mark;
  const r = await commit(db, { request: "answers-" + mark, bulk: true, who: ctx.caller, day: ctx.today, reason: source ? `Source: ${clip(source, 200)}` : null, changes });
  if (r.repeated) return { saved: false, already_saved: true, summary: r.summary, change: r.seq, ...(r.undone && { removed: true, say: "The owner removed this on the website after it was saved." }) };
  const after = await light(db, ctx.zone), done = settling(after, ctx.today);
  if (done.length) await commit(db, { request: "settled-" + mark, who: ctx.caller, day: ctx.today, reason: "Two good answers on different days, one to a different question", changes: done.slice(0, 50) });
  const now = r.rows.filter((x) => x.type === "answer").map((x) => { const d = after.get("drill", x.row.drill), n = queue(after, ctx.today).find((q) => q.id === x.row.drill); return { question: x.row.drill, answer: x.row.id, topic: names(after, d?.topic), comes_back: n ? "Today or tomorrow" : null }; });
  return { saved: true, session: r.rows.find((x) => x.type === "session")?.row.id ?? s?.id, summary: r.summary, change: r.seq, answers: now, mistakes_fixed: done.length ? done.map((c) => after.get("mistake", c.id)?.what) : null, due_now: dueNow(after, ctx.today).length, say: "Tell him in one or two lines what improved and what to practice next. These are practice marks, not a forecast." };
}

// After a real interview ----------------------------------------------------
async function debrief(db, a, ctx) {
  const b = await outline(db, ctx.zone), today = ctx.today, app = which(b, a, today, {}) ?? no("Name the firm, or pass the application's number."), source = clip(a.source ?? no("Say where this comes from, such as the owner's own words in this chat, or the transcript's name."), 400);
  const steps = b.where("stage", "application", app.id).filter((s) => ["interview", "case", "assessment"].includes(s.stage) && s.state !== "canceled" && b.day(s) <= today && s.state !== "invited" && (!a.round || !s.round || s.round === a.round) && (!a.day || s.day === a.day)).sort((x, y) => (y.stage === "interview") - (x.stage === "interview") || (!!a.round && (y.round === a.round) - (x.round === a.round)) || y.day.localeCompare(x.day));
  if (!steps.length) no("No interview that has taken place is saved for this application. Log it first with crm_log, with its date and state done, and only if he says it took place.");
  if (steps.filter((s) => s.stage === steps[0].stage && s.day === steps[0].day && s.round === steps[0].round).length > 1 || (!a.round && steps.filter((s) => s.stage === steps[0].stage && s.day === steps[0].day).length > 1)) no("Two interviews on that day fit. Pass the round.");
  const step = steps[0], day = step.day, { round: [had] = [], meeting = [] } = await chosen(db, [["round", "stage = ?", step.id], ["meeting", "application = ? AND purpose = 'interview' AND state = 'done'", app.id]]), all = await bank(db), changes = [];
  const mark = await hash([step.id, a.transcript ?? null, a.covered ?? null, a.learned ?? null, a.felt ?? null, (a.questions ?? []).map((q) => q.question ?? keyOf(q.asked ?? q.text ?? "")), (a.feedback ?? []).map((f) => f.said)]);
  // He says it happened, so a step that was still marked as planned is now done.
  const named = a.round && !step.round && step.stage === "interview";
  if (step.state !== "done" || named) changes.push({ do: "edit", type: "stage", id: step.id, version: step.version, set: { state: "done", ...(named && { round: a.round }) } });
  const set = { format: a.format, minutes: whole(a.minutes, 1, 600, "Minutes"), record: a.record, felt: a.felt, felt_note: clip(a.felt_note, 600), covered: clip(a.covered, 2000), gaps: clip(a.missing, 1500), learned: clip(a.learned, 1500), ref: a.transcript ? "transcript|" + (await hash(plain(a.transcript))) : undefined }, given = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined && v !== null)), id = had?.id ?? "@round", held = [];
  // What is already written down stays, unless he wants it replaced. New questions are always welcome.
  if (had && !a.replace) for (const k of Object.keys(given)) if (had[k] && !(k === "record" && had[k] === "none") && !(k === "format" && had[k] === "unclear") && !(k === "ref")) { if (had[k] !== given[k]) held.push(TYPES.round.fields[k].label); delete given[k]; }
  if (had) { if (Object.keys(given).some((k) => (had[k] ?? null) !== given[k])) changes.push(edit("round", had, { ...given, source: clip([had.source, source].filter((x, i, l) => x && l.indexOf(x) === i && !(i && l[0].includes(x))).join("; "), 500) })); }
  else changes.push(add("round", { stage: step.id, application: app.id, meeting: meeting.find((m) => m.day === day)?.id ?? null, format: "unclear", record: "memory", ...given, source }, { as: "round" }));
  const old = had ? (await chosen(db, [["answer", "round = ?", had.id]])).answer : [], there = new Set(old.map((x) => x.drill)), made = new Map(), skipped = [];
  (a.questions ?? []).forEach((q, i) => { const text = q.text ?? q.asked, known = q.question ?? (q.wording === "subject" ? null : all.drill.find((d) => d.key === keyOf(text ?? ""))?.id), twice = q.wording === "subject" ? old.some((x) => plain(x.words) === plain(text)) : known && there.has(known); if (twice) return skipped.push(clip(text ?? known, 80)); if (known) there.add(known); const got = pieces(b, all, { ...q, text }, i, { taken: there, place: { round: id }, day, grader: ctx.caller, real: true, source, bank: made }); got.filter((c) => c.type === "answer").forEach((c) => { c.set.turn = old.length + i + 1; there.add(c.set.drill); }); changes.push(...got); });
  const told = had ? (await chosen(db, [["review", "round = ?", had.id]])).review : [];
  for (const f of a.feedback ?? []) if (!told.some((r) => plain(r.words ?? r.note) === plain(f.said))) changes.push(add("review", { round: id, grader: "interviewer", day, note: clip(f.said, 400), words: f.said.length > 400 ? clip(f.said, 4000) : null, stands: "yes", certainty: f.exact ? "confirmed" : "reported", source }));
  if (a.assessment) changes.push(add("review", { round: id, grader: ctx.caller, day: today, note: clip(a.assessment, 400), words: a.assessment.length > 400 ? clip(a.assessment, 4000) : null, stands: "yes", certainty: "inferred", source }));
  const todo = b.all("assignment").find((x) => x.about === `debrief|${step.id}` && x.state === "open"); if (todo) changes.push({ do: "edit", type: "assignment", id: todo.id, version: (await some(db, ["assignment"], { only: { assignment: "id = ?1" }, at: todo.id })).assignment[0].version, set: { state: "done" } });
  const stays = held.length ? { left_as_it_was: held, to_replace: "Pass replace as true, if the owner wants the new wording." } : {};
  if (!changes.length) return { saved: false, already_saved: true, debrief: had.id, already_there: skipped, ...stays, say: "Everything else is already saved." };
  let r; try { r = await commit(db, { request: "debrief-" + mark, bulk: true, who: ctx.caller, day: today, reason: `Source: ${clip(source, 200)}`, changes }); } catch (e) { if (/already saved/.test(e.message)) return { saved: false, already_saved: true, say: "That transcript was already imported. Pass only what is new, without the transcript's name." }; throw e; }
  return { saved: !r.repeated, already_saved: !!r.repeated, debrief: r.rows.find((x) => x.type === "round")?.row.id ?? had?.id, interview: `${step.round ? say(step.round) : STAGES[step.stage].say}, ${roleName(b, b.get("role", app.role))}, ${shortDate(day)}`, summary: r.summary, change: r.seq, already_there: skipped.length ? skipped : null, ...stays, next: ["Offer to draft a thank-you note for him to send himself. Never send it.", "If someone promised something, save it with crm_log as a task or a note.", "Do not record another round unless he was invited to one."] };
}

// Smaller things ------------------------------------------------------------
async function keep(db, a, ctx) {
  const b = await light(db, ctx.zone), source = clip(a.source, 400), today = ctx.today, send = async (changes, more = {}) => { const r = await commit(db, { request: "prep-" + (await hash([a, a.kind === "later" || a.kind === "finish" ? ctx.rev : null])), who: ctx.caller, day: today, reason: source ? `Source: ${clip(source, 200)}` : null, changes }); return { saved: !r.repeated, already_saved: !!r.repeated, summary: r.summary, change: r.seq, records: r.rows.map((x) => ({ type: x.type, record: x.row.id })), ...more }; };
  const one = async (type, id) => (await chosen(db, [[type, "id = ?", id ?? ""]]))[type][0] ?? no("That record is not in the CRM."), app = () => which(b, a, today)?.id ?? null, need = (k, why) => a[k] ?? no(why);
  if (a.kind === "question") { const t = topicOf(b, need("topic", "A question needs its topic.")); return send([add("drill", { text: need("text", "Write the question."), topic: t.id, kind: a.question_kind ?? (t.kind === "behavioral" ? "behavioral" : t.kind === "case" ? "case" : t.kind === "market" ? "market" : "technical"), level: whole(a.difficulty, 1, 4, "Difficulty"), minutes: whole(a.minutes, 1, 60, "Minutes"), points: clip(a.good_answer_covers, 2000), model: clip(a.model_answer, 4000), variant: a.variant_of ?? null, origin: "prepared", state: "active", source })], { say: "It is marked as prepared for practice, not as one an interviewer asked." }); }
  if (a.kind === "story") {
    const s = a.story ?? {}, had = a.record ? await one("story", a.record) : null, shows = (a.shows ?? []).map((k) => topicOf(b, k).id); if (!had && !(s.evidence ?? a.evidence)) no("A story needs its evidence: where this experience is written down, or that the owner told it in this chat. Never fill a gap with a guess.");
    const set = Object.fromEntries(["name", "place", "period", "situation", "task", "actions", "result", "lessons", "numbers", "confirm", "brief", "full_text", "follow", "fits", "evidence"].filter((k) => s[k]).map((k) => [k, s[k]])), have = had ? (await chosen(db, [["story_topic", "story = ?", had.id]])).story_topic.map((x) => x.topic) : [];
    // An assistant drafts. Only he can call a story ready, on the website.
    const state = s.confirm ?? had?.confirm ? "needs_facts" : "draft";
    return send([had ? edit("story", had, { ...set, ...(had.state === "ready" ? {} : { state }) }) : add("story", { ...set, state, source }, { as: "story" }), ...shows.filter((t) => !have.includes(t)).map((topic) => add("story_topic", { story: had?.id ?? "@story", topic, fit: 2 }))], { say: "Saved as a draft. The owner marks it ready on the website once it is right." });
  }
  if (a.kind === "research") { const at = matchFirms(b.all("firm"), need("firm", "Name the firm.")).filter((h) => h.how === "sure"); if (at.length !== 1) no("No single firm in the CRM has that name. Ask the owner which one."); return send([add("fact", { firm: at[0].firm.id, role: a.application ? b.get("application", a.application)?.role ?? null : null, kind: a.research_kind ?? "news", body: need("text", "Write what you found, in your own words."), url: a.link ?? null, day: a.published ?? null, checked_day: today, certainty: a.link ? "confirmed" : "reported", source })]); }
  if (a.kind === "assignment") return send([add("assignment", { name: need("text", "Name the assignment."), kind: a.assignment_kind ?? "study", topic: a.topic ? topicOf(b, a.topic).id : null, application: app(), due_day: a.day ?? null, minutes: whole(a.minutes, 1, 600, "Minutes"), state: "open", why: clip(a.why, 400), source })]);
  if (a.kind === "plan") {
    const id = app() ?? no("Name the firm, or pass the application's number."), had = (await chosen(db, [["process", "application = ?", id]])).process[0], p = a.plan ?? {}, list = (v) => (Array.isArray(v) ? v.join("\n") : v), set = Object.fromEntries([["track", p.track], ["format", p.format], ["next", p.next], ["focus", list(p.focus)], ["ask", list(p.questions_to_ask)], ["avoid", list(p.already_discussed)]].filter(([, v]) => v));
    if (!Object.keys(set).length) no("There is nothing to save in the plan."); if (!had && !set.track) no(`Say what kind of interview it is: ${TRACKS.join(", ")}.`);
    return send([had ? edit("process", had, { ...set, checked_day: today }) : add("process", { application: id, ...set, checked_day: today, source })]);
  }
  if (a.kind === "correct") {
    // Someone's judgment was wrong. It stays in the history and stops counting.
    const r = await one("review", need("record", "Pass the number of the assessment, such as VG0003.")), why = need("why", "Say why it is wrong, in the owner's words."); if (r.grader === "interviewer") no("What an interviewer said stays as it is. Add the owner's own view as a note instead."); if (r.stands !== "yes") return { saved: false, already_saved: true, say: "That assessment already stopped counting." };
    return send([edit("review", r, { stands: "disputed", why: clip(why, 400) }), ...(a.score !== undefined && r.answer ? [add("review", { answer: r.answer, grader: "me", rubric: r.rubric, score: whole(a.score, 0, 4, "The mark"), day: today, note: clip(why, 400), stands: "yes", certainty: "confirmed", source })] : [])]);
  }
  if (a.kind === "finish") {
    const id = need("record", "Pass the record's number."); if (/^VW/.test(id)) { const x = await one("assignment", id); return x.state === "open" ? send([edit("assignment", x, { state: "done" })]) : { saved: false, already_saved: true, summary: x.name }; }
    if (/^VM/.test(id)) { const x = await one("mistake", id); return send([edit("mistake", x, { state: a.never_happened ? "dropped" : "settled" })]); } no("Only an assignment or a mistake can be finished here.");
  }
  if (a.kind === "later") {
    const id = need("record", "Pass the item's id."), until = need("day", "Give the day to bring it back."); if (!isDay(until) || until <= today) no("Bring it back on a day after today."); if (/^VW/.test(id)) return send([edit("assignment", await one("assignment", id), { snooze_day: until })]);
    if (!/^(interview|debrief|reviews)\|[\w-]+$/.test(id)) no("Use the id exactly as crm_prep gave it."); const had = (await chosen(db, [["assignment", "about = ?", id]])).assignment[0], kind = id.startsWith("debrief") ? "debrief" : "practice";
    return send([had ? edit("assignment", had, { state: "open", snooze_day: until }) : add("assignment", { name: clip(a.text ?? { debrief: "Write down how an interview went", practice: "Practice" }[kind], 200), kind, state: "open", snooze_day: until, about: id, source })]);
  }
  no("Choose what to save: question, story, research, assignment, plan, correct, finish or later.");
}

// Looking things up ---------------------------------------------------------
async function find(db, a, ctx) {
  const b = await light(db, ctx.zone), today = ctx.today, what = a.what ?? "topics";
  if (a.id) {
    const type = PREP.find((t) => new RegExp(`^${TYPES[t].code}\\d{4,}$`).test(a.id)) ?? no("Use a preparation record's number, such as VQ0012."), r = (await chosen(db, [[type, "id = ?", a.id]]))[type][0] ?? no("That record is not in the CRM.");
    if (type === "drill") { const got = await chosen(db, [["answer", "drill = ? ORDER BY day DESC LIMIT 12", r.id], ["review", "answer IN (SELECT id FROM answers WHERE drill = ? ORDER BY day DESC LIMIT 12)", r.id]]); return { ...ctx.as_of, question: r.id, text: r.text, topic: names(b, r.topic), where_from: wasAsked(b, r.id) ? "Asked in a real interview" : say(r.origin, "drill"), good_answer_covers: r.points, model_answer: r.model, answers: got.answer.map((x) => ({ answer: x.id, day: x.day, where: x.round ? "A real interview" : "Practice", help: x.round ? null : say(x.help), said: clip(x.said, 1500), went: x.result && say(x.result), corrected: x.fix, better: x.better, marks: got.review.filter((v) => v.answer === x.id).map((v) => ({ assessment: v.id, by: say(v.grader), guide: v.rubric, mark: v.score, note: v.note ?? clip(v.words, 600), counts: v.stands === "yes" || `No. ${v.why}` })) })) }; }
    return { ...ctx.as_of, type, record: r };
  }
  if (what === "topics") { const app = which(b, a, today), r = app && readiness(b, app.id, today), list = r ? r.topics : topics(b, today).filter((t) => t.answers || t.near.length || t.mistakes.length); return { ...ctx.as_of, ...(r && { preparing_for: roleName(b, b.get("role", app.role)), readiness: r.label, counts: r.say, means: r.means }), topics: list.slice(0, 40).map((t) => ({ topic: t.key, name: t.name, standing: t.say, proof: t.proof, last: t.last, open_mistakes: t.mistakes.map((m) => m.m.what) })), note: `Solid takes ${LEAST.questions} different questions answered well on his own, on ${LEAST.days} different days.` }; }
  if (what === "mistakes") { const ids = mistakes(b, today).slice(0, 30), { mistake = [] } = ids.length ? await chosen(db, [["mistake", "id IN (SELECT value FROM json_each(?))", JSON.stringify(ids.map((m) => m.id))]]) : {}; return { ...ctx.as_of, mistakes: ids.map((m) => { const r = mistake.find((x) => x.id === m.id); return { mistake: m.id, what: m.m.what, topic: m.topic_name, causes: m.causes.map((k) => say(k, "mistake")), how_known: say(m.m.basis, "mistake"), times: m.times, last: m.last, state: m.state, why_it_matters: m.why, corrected: r?.fix, next: m.m.next, to_fix: m.need, source: r?.source }; }) }; }
  if (what === "stories") { const { story = [] } = await chosen(db, [["story", "state <> ?", "retired"]]), of = new Map(stories(b, today).map((s) => [s.id, s])); return { ...ctx.as_of, stories: story.map((s) => ({ story: s.id, name: s.name, from: s.place, state: say(s.state), shows: of.get(s.id)?.shows.map((x) => x.name), short: s.brief, situation: clip(s.situation, 500), what_he_did: clip(s.actions, 900), result: clip(s.result, 500), numbers: s.numbers, still_to_confirm: s.confirm, told_in_interviews: of.get(s.id)?.real, heard_by: of.get(s.id)?.heard.map((h) => h.firm), overused: of.get(s.id)?.tired || null })), qualities_without_a_ready_story: covering(b, today).filter((c) => !c.ready.length).map((c) => c.name), rule: "Use only what is here. If a detail is missing, ask him." }; }
  if (what === "questions") { const t = a.topic ? topicOf(b, a.topic).id : null, words = plain(a.text ?? "").split(" ").filter(Boolean), { drill = [] } = await chosen(db, [["drill", t ? "topic = ?" : "archived = ?", t ?? 0]]), hit = drill.filter((d) => words.every((w) => d.key.includes(w)) && (!a.asked || wasAsked(b, d.id))); return { ...ctx.as_of, found: hit.length, questions: hit.slice(0, 25).map((d) => ({ question: d.id, text: clip(d.text, 300), topic: names(b, d.topic), kind: say(d.kind, "drill"), where_from: wasAsked(b, d.id) ? "Asked in a real interview" : say(d.origin, "drill"), answers: b.where("answer", "drill", d.id).length })) }; }
  if (what === "interviews" || what === "sessions") {
    const type = what === "interviews" ? "round" : "session", rows = (await some(db, [type]))[type], full = book({ ...Object.fromEntries([...BASE, ...PREP].map((t) => [t, b.all(t)])), meeting: [], meeting_person: [], person: [], [type]: rows }, ctx.zone);
    if (type === "round") return { ...ctx.as_of, interviews: rounds(full).slice(0, 20).map((r) => ({ debrief: r.id, firm: r.firm?.name, role: r.role?.name, what: r.what, day: r.day, record: say(r.r.record), covered: clip(r.r.covered, 500), felt: r.r.felt && say(r.r.felt), came_of_it: r.outcome, missing: r.r.gaps })) };
    return { ...ctx.as_of, sessions: rows.filter((s) => !s.archived && s.state !== "dropped").sort((x, y) => y.day.localeCompare(x.day)).slice(0, 20).map((s) => { const v = sessionView(full, s); return { session: s.id, kind: say(s.kind), format: say(s.format, "session"), day: s.day, state: say(s.state), with: say(s.partner), judged: v.judged, good_on_his_own: `${v.good} of ${v.alone}`, note: clip(s.note, 500) }; }) };
  }
  if (what === "progress") { const p = progressOf(b, today); return { ...ctx.as_of, practice_answers: p.practice, real_questions_recorded: p.real, last_two_weeks: share(p.now.good, p.now.n), two_weeks_before: share(p.then.good, p.then.n), comparison: p.enough ? "Both have enough answers to compare" : "Too few answers to call it a trend", improved: p.better.slice(0, 6).map((x) => `${x.name}: from ${SCORES[x.from].toLowerCase()} to ${SCORES[x.to].toLowerCase()}`), common_causes: p.causes.slice(0, 5).map((c) => `${say(c.k, "mistake")}: ${c.n}`), note: "Counts of the last five answers to each question. They describe practice and do not explain results." }; }
  no("Choose topics, questions, mistakes, stories, interviews, sessions or progress, or pass a record's number.");
}

const TOOLS = { prep: overview, brief, practice, practice_log: log, debrief, prep_save: keep, prep_find: find };
export const preps = (tool) => Object.hasOwn(TOOLS, tool);
export const prepCall = (db, tool, args, ctx) => TOOLS[tool](db, args, ctx);
