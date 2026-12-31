// What the preparation records mean today. Pure functions, shared by the website and the assistants.
//
// Schedules, mastery, open mistakes and readiness are worked out from his answers every time and never
// stored. An answer that is undone or judged again therefore cannot leave a wrong schedule behind.
import { MARKS, STAGES, numberOf, plain, say, sure } from "./model.js";
import { PLANS } from "./starter.js";
import { applicationFor, gap, live, roleName, shift, shortDate, stagesOf, when } from "./views.js";

// How long until a question comes back: after a miss the next day, then a little longer each time.
export const STEPS = [1, 3, 7, 14, 30];
export const SCORES = ["Missed", "Major gaps", "Partly right", "Good", "Strong"];
const FELT = { missed: 0, partly: 2, good: 3, strong: 4 }, GOOD = 3;
// How answers are marked. A change here gets a new name, so older marks keep the guide they were made with.
export const GUIDE = {
  name: "guide-1", scale: ["0: no answer, or wrong at the core", "1: major gaps", "2: partly right, or right with help", "3: right, with small gaps", "4: right, clear and ready for an interview"],
  marks: { technical: "Are the facts, definitions and numbers right?", reasoning: "Does each step follow, with its assumptions said out loud?", structure: "Is there a clear order, with the answer first?", communication: "Is it short, natural and easy to follow when spoken?", judgment: "Does it say what matters to the business or the lender, and what could go wrong?" },
  overall: "The overall mark is a judgment, not an average. A wrong answer at the core is 0 or 1, however well it is told. An answer that needed the solution is never above 2.",
};
// Enough to say something, and no sooner.
export const LEAST = { questions: 3, days: 2, answers: 10 };

const RANKED = { interviewer: 3, coach: 2 };
const newest = (x, y) => (x.day < y.day ? 1 : x.day > y.day ? -1 : numberOf(y.id) - numberOf(x.id));
// The judgment that counts: the interviewer's, then a coach's, then the latest one that still stands.
export function graded(b, a) {
  // The server lets the database pick it, by the same rule, and sends the mark along with the answer.
  if (a.mark !== undefined) return { score: a.mark ?? FELT[a.result] ?? null, by: a.marked_by ?? (a.result && a.result !== "unclear" ? "me" : null), review: null };
  let r = null;
  for (const x of b.where("review", "answer", a.id)) if (x.stands === "yes" && x.score !== null && (!r || (RANKED[x.grader] ?? 1) > (RANKED[r.grader] ?? 1) || ((RANKED[x.grader] ?? 1) === (RANKED[r.grader] ?? 1) && newest(x, r) < 0))) r = x;
  return r ? { score: r.score, by: r.grader, review: r.id } : { score: FELT[a.result] ?? null, by: a.result && a.result !== "unclear" ? "me" : null, review: null };
}
// Every answer that still counts, oldest first. One whose session or interview was archived does not.
// Where only the subject is known, the answer hangs on a prepared question about it. That says the
// subject came up. It never says that this question was asked, or how he would do on it.
export const answered = (b) => b.once("answers", () => b.all("answer").flatMap((a) => {
  const drill = b.get("drill", a.drill), round = b.get("round", a.round), session = b.get("session", a.session);
  return drill && (round || (session && session.state !== "dropped")) ? [{ a, id: a.id, day: a.day, drill, round, session, real: !!round, asked: !!round && a.wording !== "subject", alone: a.help === "alone", topics: [drill.topic, drill.also].filter(Boolean), ...(a.wording === "subject" ? { score: null, by: null, review: null } : graded(b, a)) }] : [];
}).sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : (x.a.turn ?? 0) - (y.a.turn ?? 0) || numberOf(x.id) - numberOf(y.id))));
const group = (b, name, keys) => b.once(name, () => { const m = new Map(); for (const t of answered(b)) for (const k of keys(t)) (m.get(k) ?? m.set(k, []).get(k)).push(t); return m; });
export const triesOf = (b, drill) => group(b, "answers by question", (t) => [t.drill.id]).get(drill) ?? [];
// Only the record of an interview shows that a question was asked in one.
export const wasAsked = (b, drill) => triesOf(b, drill).some((t) => t.asked);
// A prepared question to stand for a subject that came up, one that this interview does not use yet.
export const standIn = (drills, topic, taken) => drills.find((d) => d.topic === topic && d.state === "active" && !d.firm && !taken.has(d.id)) ?? null;
const onTopic = (b, topic) => group(b, "answers by topic", (t) => t.topics).get(topic) ?? [];

// Interviews ----------------------------------------------------------------
const KINDS = [["grants", /\bgrants?\b|philanthrop/], ["restructuring", /restructur|capital structure|special situations|liability/], ["credit", /direct lending|private credit|\bcredit\b/], ["markets", /sales and trading|(?<!capital )\bmarkets\b/], ["research", /equity research|investment analyst|long short|\bacademy\b/], ["talent", /\btalent\b|human capital/], ["equity", /private equity|growth equity/], ["banking", /investment bank|\bm and a\b|coverage|advisory|leveraged finance|capital markets|banking/]];
const FIRMS = { credit: "credit", hedge: "research", equity: "equity", bulge: "banking", elite: "banking", middle: "banking", bank: "banking", boutique: "banking" };
export function trackOf(b, app) {
  const plan = b.where("process", "application", app.id)[0], role = b.get("role", app.role);
  if (plan) return { track: plan.track, sure: true };
  const words = plain([role?.name, role?.team, role?.division].filter(Boolean).join(" ")), hit = KINDS.find(([, re]) => re.test(words));
  return { track: hit?.[0] ?? FIRMS[b.get("firm", role?.firm)?.kind] ?? "other", sure: false };
}
const VIDEO = /hirevue|video interview|willo|spark ?hire|one-way/i, TOLD = { interview: "Interview", case: "Case study", assessment: "Assessment" };
const nameStep = (s) => (s.stage === "interview" && s.round ? say(s.round) : TOLD[s.stage] ?? STAGES[s.stage].say);
// Applications with an interview behind or ahead of them. A further round is only ever shown when
// a step for it was saved. Hoping for one, or talking about one, does not make it an interview.
export const upcoming = (b, today) => b.once("interviews" + today, () => b.all("application").filter(live).flatMap((app) => {
  const role = b.get("role", app.role), firm = b.get("firm", role?.firm); if (!role || !firm) return [];
  const steps = stagesOf(b, app.id).filter((s) => ["interview", "case"].includes(s.stage) && s.state !== "canceled" && sure(s)), plan = b.where("process", "application", app.id)[0] ?? null;
  const ahead = steps.filter((s) => (s.state === "scheduled" && b.day(s) >= today) || s.state === "invited").sort((x, y) => (x.state === "invited") - (y.state === "invited") || b.day(x).localeCompare(b.day(y)));
  const video = b.where("assessment_use", "application", app.id).map((u) => b.get("assessment", u.assessment)).find((a) => a?.state === "open" && VIDEO.test(`${a.name} ${a.provider ?? ""}`));
  if (!ahead.length && !video && !steps.some((s) => s.state === "done") && !plan) return [];
  const s = ahead[0], day = s ? (s.state === "scheduled" ? b.day(s) : null) : video?.due_day ? b.day(video, "due_day", "due_at") : null, { track, sure: known } = trackOf(b, app);
  const next = s ? { step: s.id, what: nameStep(s), day, at: s.state === "scheduled" ? s.at : null, dated: !!day, say: day ? `${nameStep(s)} ${when(day, today)}` : `${nameStep(s)} is confirmed, but the date is not set yet` } : video ? { test: video.id, what: "Recorded interview", day, at: video.due_at, dated: !!day, say: day ? `Recorded interview due ${when(day, today)}` : "Recorded interview is open, with no deadline saved" } : null;
  return [{ application: app.id, role: role.id, firm: firm.id, firm_name: firm.name, name: role.name, track, known, plan, next, days: day ? gap(today, day) : null, done: steps.filter((x) => x.state === "done"), say: next?.say ?? "No further round is confirmed" }];
}).sort((x, y) => (x.days ?? 999) - (y.days ?? 999) || !!y.next - !!x.next || !!y.plan - !!x.plan || x.firm_name.localeCompare(y.firm_name)));

const needs = (track) => PLANS[track]?.topics ?? {};
// Which interviews ask about a topic. An interview he is invited to counts as near even without a date,
// because the date can come at short notice. A round that already took place counts least.
const wanted = (b, today) => b.once("wanted" + today, () => {
  const m = new Map(), byKey = new Map(b.all("topic").map((t) => [t.key, t.id]));
  for (const u of upcoming(b, today)) if (u.next || u.plan) for (const [key, weight] of Object.entries(needs(u.track))) { const id = byKey.get(key); if (id) (m.get(id) ?? m.set(id, []).get(id)).push({ u, weight, near: !u.next ? 1 : u.days !== null ? (u.days <= 21 ? 3 : 2) : u.next.step ? 3 : 2 }); }
  return m;
});

// "Why private credit?" is never practice for a grants interview, even where both ask why he wants the role.
const suits = (d, { u }) => (!d.firm || d.firm === u.firm) && (!d.tracks || d.tracks.split(", ").includes(u.track));

// Schedules -----------------------------------------------------------------
// An answer given with help never moves a question further away, because it does not show he knows it.
export function schedule(b, drill, today) {
  let level = 0, raised = null, last = null, hold = false, alone = 0, good = 0;
  const tries = triesOf(b, drill.id).filter((t) => t.asked || !t.real);
  for (const t of tries) {
    if (t.score === null) continue;
    const well = t.score >= GOOD, slow = t.a.seconds && drill.minutes && t.a.seconds > drill.minutes * 120;
    if (t.alone) { alone++; if (well) good++; }
    if (well && t.alone) { if (raised !== t.day) level = Math.min(5, level + (t.score === 4 && t.a.confidence >= 4 ? 2 : 1)); raised = t.day; }
    else if (!well) level = t.score === 2 ? Math.min(level, 1) : 0;
    hold = well && (!t.alone || slow || (t.a.confidence && t.a.confidence <= 2));
    last = t;
  }
  if (!last) return { tried: tries.length > 0, due: drill.due_day ?? (tries.length ? shift(tries.at(-1).day, 1) : null), level: 0, last: tries.at(-1)?.day ?? null, score: null, alone, good, why: tries.length ? "The answer was never judged" : null };
  const step = STEPS[Math.min(4, Math.max(0, level - (hold ? 1 : 0)))];
  let due = shift(last.day, step), why = last.score <= 1 ? `You ${last.score ? "had major gaps in" : "missed"} this on ${shortDate(last.day)}` : last.score === 2 ? `Partly right on ${shortDate(last.day)}` : `Due again after ${step === 1 ? "a day" : `${step} days`}`;
  // A question for a coming interview is seen once more two days before it.
  const soon = drill.topic && (wanted(b, today).get(drill.topic) ?? []).filter((w) => w.weight >= 2 && suits(drill, w) && w.u.days > 0).sort((x, y) => x.u.days - y.u.days)[0];
  if (soon && due > shift(soon.u.next.day, -2) && last.day < shift(soon.u.next.day, -2)) { due = shift(soon.u.next.day, -2); why = `Once more before ${soon.u.firm_name}`; }
  if (drill.due_day && drill.due_day > last.day) { due = drill.due_day; why = "You asked to see it again"; }
  return { tried: true, due, level, last: last.day, score: last.score, alone, good, why };
}

// Mistakes ------------------------------------------------------------------
// A mistake is one record however often it happens and however many causes it has. It counts as fixed
// after two good answers on his own, on different days, one of them to a different question.
const byAnswer = (b) => b.once("answers by number", () => new Map(answered(b).map((t) => [t.id, t])));
export const mistakes = (b, today) => b.once("mistakes" + today, () => b.all("mistake").filter((m) => m.state !== "dropped").map((m) => {
  const at = byAnswer(b), hits = b.where("slip", "mistake", m.id).map((s) => at.get(s.answer)).filter(Boolean).sort((x, y) => x.day.localeCompare(y.day));
  const own = [...new Set([m.drill, ...hits.map((h) => h.drill.id)].filter(Boolean))], topic = m.topic ?? b.get("drill", own[0])?.topic ?? null, last = hits.at(-1)?.day ?? m.day;
  // Good answers since, to the same question, another version of it, or anything else on the topic.
  const well = new Set(), look = (list) => { for (let i = list.length - 1; i >= 0 && list[i].day > last; i--) if (list[i].alone && list[i].score >= GOOD) well.add(list[i]); };
  if (topic) look(onTopic(b, topic));
  for (const id of own) { look(triesOf(b, id)); for (const d of [b.get("drill", b.get("drill", id)?.variant), ...b.where("drill", "variant", id)]) if (d && d.topic !== topic) look(triesOf(b, d.id)); }
  const days = new Set([...well].map((t) => t.day)).size, other = [...well].some((t) => !own.includes(t.drill.id)) || !own.length;
  const state = m.state === "settled" || (days >= 2 && other) ? "fixed" : well.size ? "improving" : "open", real = !!m.round || hits.some((h) => h.real), times = Math.max(1, hits.length), age = gap(last, today);
  const near = (wanted(b, today).get(topic) ?? []).sort((x, y) => y.near - x.near || y.weight - x.weight)[0], why = [];
  if (real) why.push("It came up in a real interview");
  if (times > 1) why.push(`It happened ${times} times`);
  if (near) why.push(`${near.u.firm_name} is likely to test it`);
  if (m.basis === "possible") why.push("It is a possible weakness, not one that was shown");
  if (state === "improving") why.push(`${days === 1 ? "One good answer" : "Good answers"} since`);
  const weight = m.severity * 2 + Math.min(3, times - 1) * 2 + (real ? 3 : 0) + (near ? near.near + (near.weight - 1) / 2 : -2) + (age <= 14 ? 2 : age <= 45 ? 1 : 0) - (m.basis === "possible" ? 4 : m.basis === "ai" ? 1 : 0) - (state === "improving" ? 2 : 0);
  return { id: m.id, m, topic, topic_name: b.get("topic", topic)?.name ?? null, state, times, last, real, weight, why, own, need: state === "fixed" ? null : days >= 2 ? "One good answer to a different question on this" : days ? `One more good answer on your own, on another day${other ? "" : ", to a different question"}` : "Two good answers on your own, on different days, one to a different question", causes: [m.kind, ...(m.also ? m.also.split(", ") : [])] };
}).sort((x, y) => (x.state === "fixed") - (y.state === "fixed") || y.weight - x.weight || y.last.localeCompare(x.last)));

// Topics --------------------------------------------------------------------
export const STANDING = { work: "Needs work", untested: "Not practiced yet", little: "Too little to tell", building: "Getting there", solid: "Solid" };
export const topics = (b, today) => b.once("topics" + today, () => { const wrong = new Map(); for (const m of mistakes(b, today)) if (m.state !== "fixed") (wrong.get(m.topic) ?? wrong.set(m.topic, []).get(m.topic)).push(m); return b.all("topic").map((t) => {
  const all = onTopic(b, t.id), mine = all.filter((x) => x.alone && x.score !== null), latest = new Map(); for (const x of mine) latest.set(x.drill.id, x);
  const good = [...latest.values()].filter((x) => x.score >= GOOD), days = new Set(mine.filter((x) => x.score >= GOOD).map((x) => x.day)).size, open = (wrong.get(t.id) ?? []), shown = open.filter((m) => m.m.basis !== "possible" && m.state === "open"), going = open.some((m) => m.state === "improving");
  const low = [...latest.values()].filter((x) => x.score <= 1), status = shown.length || low.length ? "work" : !mine.length ? "untested" : going ? "building" : latest.size < LEAST.questions || days < LEAST.days ? "little" : good.length >= 0.75 * latest.size && good.length >= LEAST.questions ? "solid" : "building";
  const near = (wanted(b, today).get(t.id) ?? []).sort((x, y) => y.near - x.near || y.weight - x.weight), last = mine.at(-1)?.day ?? null;
  const proof = mine.length ? `${good.length} of ${latest.size} ${latest.size === 1 ? "question" : "questions"} answered well on your own` : all.length ? "Only seen with help, or never judged" : "No answers yet";
  return { id: t.id, topic: t, key: t.key, name: t.name, kind: t.kind, status, say: STANDING[status], good: good.length, questions: latest.size, answers: mine.length, helped: all.length - mine.length, last, last_good: good.map((x) => x.day).sort().at(-1) ?? null, real: all.filter((x) => x.real).length, mistakes: open, near, proof, bank: b.where("drill", "topic", t.id).filter((d) => d.state === "active").length };
}); });
// Mistakes he has worked off by now. Whoever saves an answer closes them, so the open list stays short.
export const settling = (b, today) => mistakes(b, today).filter((m) => m.state === "fixed" && m.m.state === "open").map((m) => ({ do: "edit", type: "mistake", id: m.id, version: m.m.version, set: { state: "settled" } }));
// Where to spend time first, with the reasons in words.
export function weakest(b, today, { application, n = 8, kind } = {}) {
  const u = application && upcoming(b, today).find((x) => x.application === application), plan = u && needs(u.track);
  return topics(b, today).filter((t) => (!kind || t.kind === kind) && (plan ? plan[t.key] : t.near.length || t.mistakes.length || t.answers)).map((t) => {
    const w = plan ? plan[t.key] : t.near[0]?.weight ?? 0, top = t.mistakes[0], weight = (top ? top.weight : 0) + { work: 4, untested: 2, little: 1, building: 1, solid: -6 }[t.status] + w * (plan ? 1.5 : t.near[0]?.near ?? 0.3);
    return { ...t, weight, need: w, why: [...(top ? [top.m.what, ...top.why.slice(0, 2)] : []), ...(!top && w ? [w === 3 ? "A core topic for your interviews" : "Likely to come up"] : []), t.proof] };
  }).filter((t) => t.status !== "solid").sort((x, y) => y.weight - x.weight || x.name.localeCompare(y.name)).slice(0, n);
}

// Practice ------------------------------------------------------------------
const TIME = { technical: 3, behavioral: 3, fit: 2, case: 10, market: 3, math: 1, pitch: 5 };
export const minutesOf = (d) => d.minutes ?? TIME[d.kind];
// What to practice now, most useful first. Every line says why it is there.
// A question made for one firm, or for one kind of interview, stays out of every other set. So does a
// "why" question that someone asked him: why one firm or one kind of work says nothing about another.
const aims = (b, application, today) => b.once(["aims", today, application].join(), () => { const app = b.get("application", application), all = application ? [{ track: app ? trackOf(b, app).track : null, firm: b.get("role", app?.role)?.firm }] : upcoming(b, today).filter((u) => u.next || u.plan); return { firms: new Set(all.map((u) => u.firm)), tracks: new Set(all.map((u) => u.track).filter(Boolean)) }; });
const meant = (b, d, application, today) => {
  const why = b.get("topic", d.topic)?.key, from = /^why-/.test(why) && !d.firm && !d.tracks ? triesOf(b, d.id).filter((t) => t.asked).map((t) => b.get("application", t.round.application)).filter(Boolean) : []; if (!d.firm && !d.tracks && !from.length) return true;
  const { firms, tracks } = aims(b, application, today); if (from.length) return from.some((app) => (why === "why-firm" ? firms.has(b.get("role", app.role)?.firm) : tracks.has(trackOf(b, app).track))); return (!d.firm || firms.has(d.firm)) && (!d.tracks || !tracks.size || d.tracks.split(", ").some((t) => tracks.has(t)));
};
export const queue = (b, today, { application, topic } = {}) => b.once(["queue", today, application, topic].join(), () => {
  const plan = application && needs(upcoming(b, today).find((u) => u.application === application)?.track ?? "other"), out = new Map(), key = (id) => b.get("topic", id)?.key;
  const fits = (d) => d.state === "active" && meant(b, d, application, today) && (!topic || d.topic === topic || d.also === topic) && (!plan || plan[key(d.topic)] || plan[key(d.also)]);
  const put = (d, why, weight, sort) => { if (d && fits(d) && !(out.get(d.id)?.weight >= weight)) out.set(d.id, { id: d.id, drill: d, minutes: minutesOf(d), why, weight, sort, topic: b.get("topic", d.topic)?.name ?? null }); };
  const plans = new Map(b.all("drill").map((d) => [d.id, schedule(b, d, today)])), wrong = new Map();
  for (const m of mistakes(b, today)) if (m.state !== "fixed") for (const id of m.own) if (!wrong.has(id)) wrong.set(id, m);
  for (const d of b.all("drill")) { const s = plans.get(d.id); if (s.due && s.due <= today) { const m = wrong.get(d.id); put(d, s.why, 6 + (m ? m.weight : 0) + Math.min(4, gap(s.due, today) / 4) + (s.score !== null && s.score <= 1 ? 3 : 0), "due"); } }
  // A mistake comes back as a different question, so that he learns the idea and not the answer.
  for (const m of mistakes(b, today)) if (m.state !== "fixed") {
    const near = new Set([...m.own.flatMap((id) => [...b.where("drill", "variant", id), b.get("drill", b.get("drill", id)?.variant)]), ...b.where("drill", "topic", m.topic ?? "none")].filter(Boolean));
    const fresh = [...near].filter((d) => !m.own.includes(d.id) && plans.get(d.id).last !== today && !(plans.get(d.id).score >= GOOD && plans.get(d.id).due > today)).sort((x, y) => plans.get(x.id).tried - plans.get(y.id).tried || m.own.includes(y.variant) - m.own.includes(x.variant) || (x.level ?? 2) - (y.level ?? 2) || x.id.localeCompare(y.id));
    fresh.slice(0, 2).forEach((d, i) => put(d, `A new question on a mistake: ${m.m.what}`, 4 + m.weight - i * 6, "mistake"));
  }
  for (const t of topics(b, today)) { const w = plan ? plan[t.key] ?? 0 : t.near[0]?.weight ?? 0; if (w >= 2 && ["untested", "little"].includes(t.status)) b.where("drill", "topic", t.id).map((d) => ({ d, at: plan ? t.near[0] : t.near.find((x) => suits(d, x)) })).filter(({ d, at }) => !plans.get(d.id).tried && fits(d) && (plan || at?.weight >= 2)).sort((x, y) => (x.d.level ?? 2) - (y.d.level ?? 2) || x.d.id.localeCompare(y.d.id)).slice(0, 2).forEach(({ d, at }, i) => { const v = plan ? w : at.weight; put(d, `${v === 3 ? "A core topic" : "Likely to come up"} for ${plan ? "this interview" : at.u.firm_name}, not practiced yet`, v * 2 + (at?.near ?? 1) * 2 - 1 - i * 1.5, "new"); }); }
  return [...out.values()].sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id));
});
export const dueNow = (b, today) => queue(b, today).filter((x) => x.sort === "due");
// As much of a list as fits the time. No topic takes more than two places until the others had a turn.
export function fit(list, minutes) {
  const out = [], rest = [], used = new Map(); let left = minutes;
  const take = (x) => { if (x.minutes <= left || (!out.length && x.minutes <= minutes * 1.5)) { out.push(x); left -= x.minutes; used.set(x.topic, (used.get(x.topic) ?? 0) + 1); return true; } };
  for (const x of list) if ((used.get(x.topic) ?? 0) >= 2) rest.push(x); else take(x);
  for (const x of rest) take(x);
  return out;
}
// The questions for one session or mock interview, picked from his own record.
const ASKS = { technical: (d) => ["technical", "math"].includes(d.kind), behavioral: (d) => ["behavioral", "fit"].includes(d.kind), rapid: (d) => minutesOf(d) <= 3 && ["technical", "math"].includes(d.kind), credit_case: (d) => d.kind === "case" || ["technical"].includes(d.kind), equity_case: (d) => ["pitch", "case", "market"].includes(d.kind), mixed: () => true, superday: () => true, drill: () => true, firm: (d) => d.kind !== "math", resume: (d) => d.kind === "fit" };
const CREDIT = new Set(Object.keys(PLANS.credit.topics)), VIEW = new Set(["stock-pitch", "research-method", "commercial", "market-awareness", "comps", "dcf"]);
export function buildSet(b, today, { format = "mixed", minutes = 15, application, topic, level, track } = {}) {
  const u = application && upcoming(b, today).find((x) => x.application === application), plan = needs(track ?? u?.track ?? ""), aim = (id) => b.get("topic", id)?.key, now = new Map([...(application ? [] : queue(b, today)), ...queue(b, today, { application, topic })].map((x) => [x.id, x]));
  const here = (d) => !application || topic || !Object.keys(plan).length || plan[aim(d.topic)] || plan[aim(d.also)];
  const ok = (d) => d.state === "active" && meant(b, d, application, today) && (ASKS[format] ?? ASKS.mixed)(d) && (!topic || d.topic === topic || d.also === topic) && (!level || Math.abs((d.level ?? 2) - level) <= 1) && (format !== "credit_case" || CREDIT.has(aim(d.topic))) && (format !== "equity_case" || VIEW.has(aim(d.topic)));
  const all = b.all("drill").filter(ok), near = all.filter(here), pool = (near.length ? near : all).map((d) => { const x = now.get(d.id), s = schedule(b, d, today), w = plan[aim(d.topic)] ?? 0; return { id: d.id, drill: d, minutes: minutesOf(d), topic: b.get("topic", d.topic)?.name ?? null, why: x?.why ?? (s.tried ? `Last answered ${shortDate(s.last)}` : "Not practiced yet"), weight: (x ? 10 + x.weight : 0) + w * 2 + (s.tried ? -4 : 0) + (u && d.firm === u.firm ? 6 : 0) + (format.endsWith("_case") && ["case", "pitch"].includes(d.kind) ? 8 : 0) }; }).sort((x, y) => y.weight - x.weight || x.id.localeCompare(y.id));
  if (!["mixed", "superday"].includes(format)) return fit(pool, minutes);
  // A mixed session keeps the balance that this kind of interview has.
  const mix = PLANS[track ?? u?.track]?.mix ?? [["technical", 60], ["behavioral", 40]], out = [];
  for (const [f, share] of mix) out.push(...fit(pool.filter((x) => (ASKS[f] ?? ASKS.mixed)(x.drill) && !out.some((o) => o.id === x.id)), Math.max(3, Math.round((minutes * share) / 100))));
  const left = minutes - out.reduce((n, x) => n + x.minutes, 0);
  return left >= 2 ? [...out, ...fit(pool.filter((x) => !out.some((o) => o.id === x.id)), left)] : out;
}

// Stories -------------------------------------------------------------------
const FITTING = new Set(["resume-walk", "why-finance", "why-role", "why-firm"]);
export const stories = (b, today) => b.once("stories" + today, () => b.all("story").filter((s) => s.state !== "retired").map((s) => {
  const told = answered(b).filter((t) => t.a.story === s.id), real = told.filter((t) => t.real), heard = [...new Map(real.map((t) => { const app = b.get("application", t.round.application), role = b.get("role", app?.role), who = b.where("meeting_person", "meeting", t.round.meeting ?? "none").map((w) => b.get("person", w.person)?.name).filter(Boolean); return [role?.firm ?? t.id, { firm: b.get("firm", role?.firm)?.name ?? "An interview", firm_id: role?.firm, who, day: t.day }]; })).values()];
  return { id: s.id, s, shows: b.where("story_topic", "story", s.id).map((x) => ({ id: x.id, topic: x.topic, key: b.get("topic", x.topic)?.key, name: b.get("topic", x.topic)?.name, fit: x.fit ?? 2 })).filter((x) => x.name).sort((x, y) => y.fit - x.fit), told: told.length, real: real.length, last: told.at(-1)?.day ?? null, heard, tired: real.length >= 3 && real.length > answered(b).filter((t) => t.real && t.a.story).length / 2 };
}));
// Which qualities have a story behind them, and which have none.
export const covering = (b, today) => b.once("covering" + today, () => { const all = stories(b, today); return b.all("topic").filter((t) => t.kind === "behavioral" && !FITTING.has(t.key)).map((t) => { const has = all.filter((s) => s.shows.some((x) => x.topic === t.id)), ready = has.filter((s) => s.s.state === "ready" && s.shows.find((x) => x.topic === t.id).fit >= 2); return { id: t.id, key: t.key, name: t.name, ready: ready.map((s) => s.s.name), drafts: has.filter((s) => !ready.includes(s)).map((s) => s.s.name), wanted: (wanted(b, today).get(t.id) ?? []).map((w) => w.u.firm_name) }; }); });

// Looking back --------------------------------------------------------------
export function roundView(b, r) {
  const step = b.get("stage", r.stage), app = b.get("application", r.application), role = b.get("role", app?.role), at = answered(b).filter((t) => t.round?.id === r.id), said = b.where("review", "round", r.id).filter((x) => x.stands === "yes");
  // What came after, in the pipeline's own words.
  const later = step ? stagesOf(b, r.application).filter((s) => s.id !== step.id && s.day >= step.day && s.state !== "canceled" && (STAGES[s.stage].end || ["interview", "offer"].includes(s.stage))) : [], next = later[0];
  return { id: r.id, r, step, day: step?.day ?? null, what: step ? nameStep(step) : "Interview", role, firm: b.get("firm", role?.firm), with: b.where("meeting_person", "meeting", r.meeting ?? "none").map((w) => b.get("person", w.person)).filter(Boolean), answers: at.sort((x, y) => (x.a.turn ?? 99) - (y.a.turn ?? 99)), feedback: said, outcome: next ? (STAGES[next.stage].end ? STAGES[next.stage].say : `Moved on to ${nameStep(next).toLowerCase()}`) : live(app) ? "Waiting for an answer" : say(app?.status) };
}
export const rounds = (b) => b.once("rounds", () => b.all("round").map((r) => roundView(b, r)).sort((x, y) => (y.day ?? "").localeCompare(x.day ?? "") || y.id.localeCompare(x.id)));
// Interviews that took place and have nothing written down about them yet.
export function undebriefed(b, today, days = 30) {
  return b.all("stage").filter((s) => ["interview", "case"].includes(s.stage) && s.state === "done" && sure(s) && gap(s.day, today) <= days && !b.where("round", "stage", s.id).some((r) => r.record !== "none")).map((s) => { const role = b.get("role", b.get("application", s.application)?.role); return { step: s.id, application: s.application, day: s.day, title: `${nameStep(s)}, ${roleName(b, role)}` }; }).sort((x, y) => y.day.localeCompare(x.day));
}
export function sessionView(b, s) {
  const at = answered(b).filter((t) => t.session?.id === s.id), marked = at.filter((t) => t.score !== null), alone = marked.filter((t) => t.alone);
  return { id: s.id, s, coach: b.get("person", s.coach), for: s.application ? roleName(b, b.get("role", b.get("application", s.application)?.role)) : null, answers: at, judged: marked.length, good: alone.filter((t) => t.score >= GOOD).length, alone: alone.length, reviews: b.where("review", "session", s.id).filter((x) => x.stands === "yes"), marks: Object.fromEntries(MARKS.map((k) => { const v = at.flatMap((t) => b.where("review", "answer", t.id).filter((x) => x.stands === "yes" && x[k] !== null).map((x) => x[k])); return [k, v.length >= 3 ? Math.round((10 * v.reduce((n, x) => n + x, 0)) / v.length) / 10 : null]; })) };
}

// Readiness -----------------------------------------------------------------
// How much of what an interview tests has been practiced, and how that went. It says nothing about
// the chance of an offer.
export function readiness(b, application, today) {
  const app = b.get("application", application), { track } = trackOf(b, app), plan = needs(track), list = topics(b, today).filter((t) => plan[t.key]).map((t) => ({ ...t, need: plan[t.key] })).sort((x, y) => y.need - x.need || x.name.localeCompare(y.name)), core = list.filter((t) => t.need === 3), n = (l, s) => l.filter((t) => t.status === s).length;
  const tested = list.filter((t) => t.answers > 0 && ["solid", "building", "work"].includes(t.status)).length, weak = core.filter((t) => t.status === "work"), solid = n(core, "solid");
  const answers = list.reduce((s, t) => s + t.answers, 0), short = answers < LEAST.answers || tested < list.length / 2;
  return { track, topics: list, core: core.length, solid, tested, total: list.length, answers, enough: !short, label: weak.length ? `${weak.length} core ${weak.length === 1 ? "topic needs" : "topics need"} work` : short ? "Too little practice to tell" : solid >= 0.75 * core.length ? "The core topics look solid" : "Getting there", say: `${tested} of ${list.length} topics ${tested === 1 ? "has" : "have"} been tested, from ${answers} ${answers === 1 ? "answer" : "answers"} on your own. ${solid} of ${core.length} core topics look solid.`, means: "This counts practice. It is not your chance of an offer." };
}

// Everything for one interview, from his own records first.
const lines = (s) => (s ?? "").split("\n").map((x) => x.replace(/^[-•]\s*/, "").trim()).filter(Boolean);
export function briefing(b, application, today) {
  const app = b.get("application", application), role = b.get("role", app?.role), firm = b.get("firm", role?.firm); if (!firm) return null;
  const u = upcoming(b, today).find((x) => x.application === application), plan = b.where("process", "application", application)[0] ?? null, { track, sure: known } = trackOf(b, app), P = PLANS[track], here = b.where("person", "firm", firm.id), past = rounds(b).filter((r) => r.r.application === application).reverse(), met = new Set(past.flatMap((r) => r.with.map((p) => p.id)));
  const notes = [...b.where("note", "firm", firm.id), ...here.flatMap((p) => b.where("note", "person", p.id))].filter((x, i, l) => l.findIndex((y) => y.id === x.id) === i), people = here.map((p) => ({ p, said: notes.filter((n) => n.person === p.id && ["conversation", "advice", "next"].includes(n.kind)).sort((x, y) => (y.day ?? "").localeCompare(x.day ?? "")), interviewer: met.has(p.id) })).filter((x) => x.said.length || x.interviewer).sort((x, y) => y.interviewer - x.interviewer || (y.p.last_day ?? "").localeCompare(x.p.last_day ?? ""));
  const facts = b.where("fact", "firm", firm.id).filter((f) => !f.role || f.role === role.id).sort((x, y) => (y.day ?? "").localeCompare(x.day ?? "")), old = (f) => gap(f.checked_day, today) > (["news", "deal"].includes(f.kind) ? 21 : 120), told = stories(b, today).map((s) => ({ ...s, use: s.shows.filter((x) => P.topics[x.key]).reduce((n, x) => n + x.fit * P.topics[x.key], 0), here: s.heard.find((h) => h.firm_id === firm.id) })).filter((s) => s.use > 0).sort((x, y) => !!x.here - !!y.here || (y.s.state === "ready") - (x.s.state === "ready") || y.use - x.use);
  const set = queue(b, today, { application }), missing = [];
  if (!plan) missing.push("No interview plan is saved, so the kind of interview is a guess from the role's name.");
  if (!u?.next) missing.push("No further round is confirmed. Prepare as if there could be one, without assuming it.");
  else if (!u.next.dated) missing.push("The date is not set yet.");
  for (const r of past) if (r.r.gaps) missing.push(`${r.what}, ${shortDate(r.day)}: ${r.r.gaps}`);
  for (const s of undebriefed(b, today, 400)) if (s.application === application) missing.push(`Nothing is written down about the ${nameStep(b.get("stage", s.step)).toLowerCase()} on ${shortDate(s.day)}.`);
  if (!facts.some((f) => ["news", "deal"].includes(f.kind))) missing.push("No recent news about the firm is saved.");
  else if (facts.filter((f) => ["news", "deal"].includes(f.kind)).every(old)) missing.push("The saved news is more than three weeks old. Check it again.");
  return { application, app, role, firm, track, known, about: P.say, plan, next: u?.next ?? null, days: u?.days ?? null, status: u?.say ?? "No interview is saved", past, people, facts: facts.map((f) => ({ ...f, stale: old(f) })), asked: notes.filter((n) => n.kind === "asked").map((n) => n.body), ask: lines(plan?.ask), avoid: lines(plan?.avoid), focus: lines(plan?.focus), stories: told, weak: weakest(b, today, { application, n: 6 }), practice: set.slice(0, 12), ready: readiness(b, application, today), missing };
}

// Progress ------------------------------------------------------------------
export const share = (k, n) => (n >= LEAST.answers ? `${Math.round((100 * k) / n)}% (${k} of ${n})` : `${k} of ${n}`);
export function progressOf(b, today) {
  const all = answered(b), practice = all.filter((t) => !t.real && t.alone && t.score !== null), good = (l) => l.filter((t) => t.score >= GOOD).length, week = (n) => { const to = shift(today, -7 * n), from = shift(to, -6), l = practice.filter((t) => t.day >= from && t.day <= to); return { from, to, n: l.length, good: good(l) }; };
  const count = (list, key) => { const m = new Map(); for (const x of list) for (const k of [key(x)].flat()) m.set(k, (m.get(k) ?? 0) + 1); return [...m].map(([k, n]) => ({ k, n })).sort((x, y) => y.n - x.n || String(x.k).localeCompare(y.k)); };
  const open = mistakes(b, today).filter((m) => m.m.basis !== "possible"), now = practice.filter((t) => gap(t.day, today) <= 14), then = practice.filter((t) => gap(t.day, today) > 14 && gap(t.day, today) <= 28);
  const better = topics(b, today).flatMap((t) => { const l = onTopic(b, t.id).filter((x) => x.alone && x.score !== null), first = l[0], last = l.at(-1); return l.length >= 2 && last.score - first.score >= 1 ? [{ name: t.name, id: t.id, from: first.score, to: last.score, n: l.length }] : []; }).sort((x, y) => y.to - y.from - (x.to - x.from));
  const went = (key) => count(rounds(b), key).map(({ k, n }) => { const l = rounds(b).filter((r) => key(r) === k); return { k, n, on: l.filter((r) => /^Moved on|^Offer/.test(r.outcome)).length, ended: l.filter((r) => /Rejected|Closed|Withdrawn/.test(r.outcome)).length }; });
  return { answers: all.length, practice: practice.length, real: all.filter((t) => t.real).length, helped: all.filter((t) => !t.alone).length, sessions: b.all("session").filter((s) => s.state === "done").length, weeks: [5, 4, 3, 2, 1, 0].map(week), now: { n: now.length, good: good(now) }, then: { n: then.length, good: good(then) }, enough: now.length >= LEAST.answers && then.length >= LEAST.answers, better, causes: count(open, (m) => m.m.kind), factors: count(open, (m) => m.causes), byKind: count(practice, (t) => t.drill.kind).map(({ k, n }) => ({ k, n, good: good(practice.filter((t) => t.drill.kind === k)) })), rounds: went((r) => r.role ? trackOf(b, b.get("application", r.r.application)).track : "other") };
}

// The short list for a morning message, and the feed Dot can read. Every line has a name that stays the
// same, so nothing is raised twice, and putting one off is remembered under that name.
export function prepFeed(b, today, { minutes = 20 } = {}) {
  const put = new Map(b.all("assignment").filter((a) => a.about).map((a) => [a.about, a])), off = (key) => { const a = put.get(key); return !!a && (a.state !== "open" || (!!a.snooze_day && a.snooze_day > today)); }, items = [], add = (id, kind, priority, say, more) => { if (!off(id)) items.push({ id, kind, priority, say, ...more }); };
  for (const u of upcoming(b, today)) if (u.next) add(`interview|${u.next.step ?? u.next.test}`, "interview", u.days !== null && u.days <= 3 ? "high" : "normal", `${u.firm_name}: ${u.next.say}`, { application: u.application, day: u.next.day });
  for (const s of undebriefed(b, today, 21)) add(`debrief|${s.step}`, "debrief", gap(s.day, today) <= 3 ? "high" : "normal", `Write down how it went: ${s.title}, ${shortDate(s.day)}`, { application: s.application, day: s.day });
  for (const a of b.all("assignment")) if (a.state === "open" && !a.about?.includes("|") && !(a.snooze_day && a.snooze_day > today)) items.push({ id: a.id, kind: "assignment", priority: a.due_day && a.due_day <= shift(today, 1) ? "high" : "normal", say: a.name, day: a.due_day, minutes: a.minutes });
  const list = queue(b, today), due = dueNow(b, today), set = fit(list, minutes);
  if (due.length) add("reviews|" + today, "reviews", "normal", `${due.length} ${due.length === 1 ? "question is" : "questions are"} due again, about ${due.reduce((n, x) => n + x.minutes, 0)} minutes`, { day: today });
  const order = { high: 0, normal: 1 };
  return { next: upcoming(b, today).find((u) => u.next) ?? null, due: due.length, set, minutes: set.reduce((n, x) => n + x.minutes, 0), items: items.sort((x, y) => order[x.priority] - order[y.priority] || (x.day ?? "9").localeCompare(y.day ?? "9") || x.id.localeCompare(y.id)) };
}

// What he pastes into a chat to practice there. It carries the record numbers and the questions, so it
// works with any assistant, and one that reaches the CRM can save the results itself.
export function handoff(b, { session, set, format, minutes, application }) {
  const role = application && b.get("role", b.get("application", application)?.role), about = role ? ` for ${roleName(b, role)}` : "";
  return [`Be my interviewer for a ${minutes}-minute ${say(format, "session").toLowerCase()} session${about}. ${session ? `It is session ${session} in my recruiting CRM.` : ""}`.trim(), "Ask one question at a time and wait for my spoken-style answer. Press me on why each assumption holds. Do not show what a good answer covers until I have tried. Then mark it from 0 to 4 and tell me the one thing to fix.", `Marks: ${GUIDE.scale.join("; ")}.`, "", ...set.map((x, i) => `${i + 1}. [${x.id}] ${x.drill.text}\n   For you only, a good answer covers: ${x.drill.points ?? "use your judgment"}`), "", session ? `When we finish, save each answer with crm_practice_log under session ${session}. If you cannot reach my CRM, give me a list with each question's number, my mark, whether I needed help, and the main mistake, so I can enter it.` : "When we finish, give me a list with each question's number, my mark, whether I needed help, and the main mistake."].join("\n");
}
export const appFor = (b, role) => applicationFor(b, role)?.id ?? null;
