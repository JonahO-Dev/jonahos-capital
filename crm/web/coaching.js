// The Prep pages and what slides out from them. They only show and sort. What anything means is worked
// out in shared/prep.js, so an assistant gives the same answer.
import { MARKS, MISTAKES, TYPES, say } from "../shared/model.js";
import { SCORES, STANDING, answered, briefing, buildSet, covering, dueNow, fit, graded, handoff, minutesOf, mistakes, prepFeed, progressOf, queue, readiness, rounds, roundView, schedule, sessionView, share, stories, topics, triesOf, upcoming, wasAsked, weakest } from "../shared/prep.js";
import { PLANS } from "../shared/starter.js";
import { plain } from "../shared/model.js";
import { roleName, when } from "../shared/views.js";
import { date, empty, html, icon, longDate, plural, time } from "./ui.js";

const SECTIONS = [["overview", "Overview"], ["next", "Interviews"], ["practice", "Today’s practice"], ["topics", "Topics"], ["mistakes", "Mistakes"], ["bank", "Question bank"], ["stories", "Stories"], ["cases", "Case studies"], ["mocks", "Mock interviews"], ["progress", "Progress"]];
const TIMES = [5, 15, 30, 45, 60];
const title = (name, lede, tools) => html`<div class="title"><div><h1>${name}</h1><p>${lede}</p></div>${tools && html`<div class="tools">${tools}</div>`}</div>`;
const list = (items) => html`<ul>${items.map((x) => html`<li>${x}</li>`)}</ul>`;
const more = (all, ui, key, n, draw) => html`${(ui[key] ? all : all.slice(0, n)).map(draw)}${all.length > n && html`<button class="quiet" data-flip="${key}">${ui[key] ? "Show fewer" : `Show all ${all.length}`}</button>`}`;
const choose = (name, words, now, options) => html`<label class="mini"><span>${words}</span><select data-pick="${name}">${options.map(([v, w]) => html`<option value="${v}" ${v === now && html`selected`}>${w}</option>`)}</select></label>`;
const go = (section, words, main) => html`<button class="${main ? "btn main" : "quiet"}" data-set="prep" data-value="${section}">${words}</button>`;
const act = (what, words, more = {}, main) => html`<button class="btn ${main ? "main" : ""}" data-do="${what}" ${Object.entries(more).map(([k, v]) => v !== undefined && v !== null && html`data-${k}="${v}" `)}>${words}</button>`;
const fresh = (type, words, given = {}) => html`<button class="quiet" data-new="${type}" data-given="${JSON.stringify(given)}">${words}</button>`;
const cut = (s, n = 150) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const min = (n) => `${n} min`;
export const standing = (code) => html`<span class="tag ${{ work: "work", solid: "full", untested: "maybe", little: "maybe" }[code] ?? ""}">${STANDING[code]}</span>`;
const mark = (n) => (n === null ? html`<span class="tag maybe">Not judged</span>` : html`<span class="score"><span class="pips" aria-hidden="true">${[1, 2, 3, 4].map((i) => html`<i class="${i <= n ? "on" : ""}"></i>`)}</span>${SCORES[n]}</span>`);
const question = (x, sub = x.why) => html`<button class="row" data-open="${x.id}"><span class="grow"><b>${cut(x.drill.text)}</b><small>${[x.topic, sub].filter(Boolean).join(". ")}</small></span><span class="due">${min(x.minutes)}</span></button>`;
const wrong = (m) => html`<button class="row" data-open="${m.id}"><span class="grow"><b>${m.m.what}</b><small>${[m.topic_name, ...m.why].filter(Boolean).join(". ")}</small></span><span class="tag ${{ open: m.m.basis === "possible" ? "maybe" : "work", fixed: "full" }[m.state] ?? ""}">${m.m.basis === "possible" && m.state === "open" ? "Possible" : { open: "Open", improving: "Improving", fixed: "Fixed" }[m.state]}</span></button>`;
const ids = (set) => set.map((x) => x.id).join();
const both = (set, more) => set.length > 0 && html`<div class="tools">${act("run", "Practice here", { ids: ids(set), ...more }, true)}${act("chat", "Practice in a chat", { ids: ids(set), ...more })}</div>`;

export function prep(s) {
  const now = SECTIONS.some(([k]) => k === s.ui.prep) ? s.ui.prep : "overview";
  if (s.prep !== "yes") return html`${title("Prep", s.prep === "failed" ? "Your preparation did not load. Reload the page." : "Loading your preparation.")}`;
  return html`<nav class="sub" aria-label="Prep">${SECTIONS.map(([k, w]) => html`<button data-set="prep" data-value="${k}" ${k === now && html`aria-current="page"`}>${w}</button>`)}</nav>${VIEWS[now](s)}`;
}

const timer = (ui) => html`<div class="toggle" role="group" aria-label="Minutes you have">${TIMES.map((n) => html`<button data-set="time" data-value="${n}" aria-pressed="${String((+ui.time || 15) === n)}">${n}</button>`)}</div>`;
const toWrite = (f, day) => f.items.filter((x) => x.kind === "debrief").map((x) => html`<div class="row"><span class="grow"><b>${x.say.replace(/^Write down how it went: /, "")}</b><small>Write down how it went while you still remember</small></span><button class="btn" data-quick="debrief" data-given="${JSON.stringify({ stage: x.id.split("|")[1] })}">Write it down</button></div>`);
const homework = (b, day) => b.all("assignment").filter((a) => a.state === "open" && !a.about?.includes("|") && !(a.snooze_day && a.snooze_day > day)).sort((x, y) => (x.due_day ?? "9").localeCompare(y.due_day ?? "9"));
const task = (a, day) => html`<div class="row"><button class="tick" data-do="finish" data-id="${a.id}" aria-label="Mark done: ${a.name}">${icon("offer")}</button><button class="grow" data-open="${a.id}"><b>${a.name}</b><small>${a.why}</small></button>${a.due_day && html`<span class="due">${date(a.due_day, day)}</span>`}</div>`;

const VIEWS = {
  overview({ b, today: day, ui }) {
    const f = prepFeed(b, day, { minutes: +ui.time || 15 }), next = f.next, due = dueNow(b, day), open = mistakes(b, day).filter((m) => m.state !== "fixed" && m.m.basis !== "possible"), p = progressOf(b, day), weak = weakest(b, day, { n: 5 }), jobs = homework(b, day), missing = covering(b, day).filter((c) => !c.ready.length && c.wanted.length);
    return html`${title("Prep", next ? `${next.firm_name}: ${next.next.say.charAt(0).toLowerCase() + next.next.say.slice(1)}.` : "No interview is confirmed right now. A little practice keeps you ready.", html`<button class="btn" data-quick="debrief">Write down an interview</button>`)}
      <div class="kpis">
        <button class="kpi" data-set="prep" data-value="practice"><span>Due again</span><b>${due.length}</b><small>${due.length ? `About ${plural(due.reduce((n, x) => n + x.minutes, 0), "minute")}` : "Nothing is due today"}</small></button>
        <button class="kpi" data-set="prep" data-value="next"><span>Interviews ahead</span><b>${upcoming(b, day).filter((u) => u.next).length}</b><small>${next ? `Next: ${next.firm_name}${next.next.day ? `, ${date(next.next.day, day)}` : ", date not set"}` : "None confirmed"}</small></button>
        <button class="kpi" data-set="prep" data-value="mistakes"><span>Open mistakes</span><b>${open.length}</b><small>${open.length ? cut(open[0].m.what, 60) : "None on record"}</small></button>
        <button class="kpi" data-set="prep" data-value="progress"><span>Answered well, last two weeks</span><b>${p.now.good}<i> of ${p.now.n}</i></b><small>${p.now.n ? "On your own, in practice" : "No practice recorded yet"}</small></button>
      </div>
      <div class="split">
        <section class="panel"><div class="title"><h2>What fits the time you have</h2>${timer(ui)}</div>${f.set.length ? html`${f.set.map((x) => question(x))}${both(f.set, { minutes: +ui.time || 15 })}` : empty("Nothing needs practice right now.")}</section>
        ${next ? html`<section class="feature"><p>Next interview</p><h2>${next.firm_name}</h2><p>${next.name}. ${next.next.say}.</p><button class="btn" data-set="brief" data-value="${next.application}" data-to="next">Prepare for it</button></section>`
        : html`<section class="feature"><p>Next interview</p><h2>None confirmed</h2><p>When an organization invites you, log the step on its role and it shows up here.</p>${go("next", "See past interviews", true)}</section>`}
      </div>
      <div class="split">
        <section class="panel"><h2>Where to spend time</h2>${weak.length ? weak.map((t) => html`<button class="row" data-open="${t.id}"><span class="grow"><b>${t.name}</b><small>${t.why.slice(0, 2).join(". ")}</small></span>${standing(t.status)}</button>`) : empty("Practice a few questions and the weak spots show up here.")}</section>
        <section class="panel"><h2>Better than before</h2>${p.better.length ? p.better.slice(0, 5).map((x) => html`<button class="row" data-open="${x.id}"><span class="grow"><b>${x.name}</b><small>First answer: ${SCORES[x.from].toLowerCase()}. Latest: ${SCORES[x.to].toLowerCase()}</small></span></button>`) : empty("This fills in once you have answered a topic at least twice.")}</section>
      </div>
      ${(f.items.some((x) => x.kind === "debrief") || jobs.length > 0) && html`<section class="panel"><div class="title"><h2>To do</h2>${fresh("assignment", "Add an assignment", { state: "open", kind: "study" })}</div>${toWrite(f, day)}${more(jobs, ui, "jobs", 5, (a) => task(a, day))}</section>`}
      ${missing.length > 0 && html`<section class="panel"><div class="title"><h2>Stories you will need</h2>${go("stories", "See your stories")}</div><p>These come up in the interviews you have, and no story is ready for them: ${missing.map((c) => c.name.toLowerCase()).join(", ")}.</p></section>`}`;
  },

  next({ b, today: day, ui }) {
    const all = upcoming(b, day), pick = all.find((u) => u.application === ui.brief) ?? all[0], old = rounds(b).filter((r) => !all.some((u) => u.application === r.r.application));
    return html`${title("Interviews", "One page for each process: what happened, who you met, what they said, and what to work on.", html`<button class="btn" data-quick="debrief">Write down an interview</button>`)}
      ${all.length > 0 && html`<div class="pills" role="group" aria-label="Interview">${all.map((u) => html`<button data-set="brief" data-value="${u.application}" aria-pressed="${String(u === pick)}">${u.firm_name}${u.days !== null && html` <i>${when(u.next.day, day)}</i>`}</button>`)}</div>`}
      ${pick ? brief(b, pick, day, ui) : html`<section class="panel">${empty("No interview is in progress. Log the invitation on the role, and it appears here.")}</section>`}
      ${old.length > 0 && html`<section class="panel"><h2>Earlier interviews</h2>${old.map((r) => past(r, day))}</section>`}`;
  },

  practice({ b, today: day, ui }) {
    const format = ui.pform ?? "", app = ui.papp ?? "", topic = ui.ptopic ?? "", minutes = +ui.time || 15, set = format || app || topic ? buildSet(b, day, { format: format || "mixed", minutes, application: app || undefined, topic: topic || undefined }) : fit(queue(b, day), minutes), due = dueNow(b, day), planned = b.all("session").filter((s) => s.state === "planned"), jobs = homework(b, day), known = topics(b, day).filter((t) => t.bank > 0).sort((x, y) => x.name.localeCompare(y.name));
    return html`${title("Today’s practice", `${due.length ? `${plural(due.length, "question")} due again.` : "Nothing is due again today."} Answer out loud first. Help is fine, but only what you do on your own counts as known.`)}
      <div class="tools bar">${timer(ui)}${choose("pform", "Kind", format, [["", "What helps most"], ...TYPES.session.fields.format.values.filter((v) => v !== "drill").map((v) => [v, say(v, "session")])])}${choose("papp", "For", app, [["", "Any interview"], ...upcoming(b, day).map((u) => [u.application, u.firm_name])])}${choose("ptopic", "Topic", topic, [["", "Any topic"], ...known.map((t) => [t.id, t.name])])}</div>
      <section class="panel"><h2>${set.length ? `${plural(set.length, "question")}, about ${plural(set.reduce((n, x) => n + x.minutes, 0), "minute")}` : "No question fits"}</h2>${set.length ? html`${set.map((x) => question(x))}${both(set, { minutes, format: format || "mixed", application: app })}` : empty("Try another topic or more time, or add questions to the bank.")}</section>
      ${due.length > 0 && html`<section class="panel"><h2>Everything that is due</h2><p>A missed question comes back the next day. Each good answer moves it further away: 3, 7, 14, then 30 days.</p>${more(due, ui, "dues", 6, (x) => question(x))}</section>`}
      ${planned.length > 0 && html`<section class="panel"><h2>Planned sessions</h2>${planned.map((s) => sitting(b, s, day))}</section>`}
      <section class="panel"><div class="title"><h2>Assignments</h2>${fresh("assignment", "Add", { state: "open", kind: "study" })}</div>${jobs.length ? jobs.map((a) => task(a, day)) : empty("Nothing to study outside of practice.")}</section>`;
  },

  topics({ b, today: day, ui }) {
    const kind = ui.tkind ?? "", all = topics(b, day), app = ui.tapp ?? "", plan = app ? PLANS[upcoming(b, day).find((u) => u.application === app)?.track]?.topics : null, shown = all.filter((t) => (!kind || t.kind === kind) && (!plan || plan[t.key])), main = shown.filter((t) => !t.topic.parent || !shown.some((x) => x.id === t.topic.parent)), r = app && readiness(b, app, day);
    const row = (t) => html`<tr data-open="${t.id}"><td><button data-open="${t.id}"><b>${t.name}</b></button><small>${t.proof}</small></td><td>${standing(t.status)}</td><td data-label="Last practiced">${t.last ? date(t.last, day) : "Never"}</td><td data-label="Open mistakes">${t.mistakes.length || ""}</td><td data-label="Questions saved">${t.bank}</td></tr>`;
    return html`${title("Topics", "Solid takes three different questions answered well on your own, on two different days. Anything less says so.", fresh("topic", "Add a topic", { kind: "technical" }))}
      <div class="tools bar">${choose("tkind", "Kind", kind, [["", "All"], ["technical", "Technical"], ["behavioral", "Behavioral"], ["case", "Cases"], ["market", "Markets"], ["firm", "Firm work"]])}${choose("tapp", "For", app, [["", "Everything"], ...upcoming(b, day).map((u) => [u.application, u.firm_name])])}</div>
      ${r && html`<section class="panel"><h2>${r.label}</h2><p>${r.say} ${r.means}</p></section>`}
      <div class="table"><table><thead><tr><th scope="col">Topic</th><th scope="col">Where you stand</th><th scope="col">Last practiced</th><th scope="col">Open mistakes</th><th scope="col">Questions</th></tr></thead><tbody>${main.flatMap((t) => [row(t), ...shown.filter((x) => x.topic.parent === t.id).map(row)])}</tbody></table></div>`;
  },

  mistakes({ b, today: day, ui }) {
    const all = mistakes(b, day), show = ui.mshow ?? "open", pick = { open: (m) => m.state !== "fixed" && m.m.basis !== "possible", possible: (m) => m.state !== "fixed" && m.m.basis === "possible", fixed: (m) => m.state === "fixed" }, some = all.filter(pick[show]), n = (k) => all.filter(pick[k]).length;
    return html`${title("Mistakes", "Each mistake is listed once, however often it happened. It counts as fixed after two good answers on your own, on different days, one of them to a different question.", fresh("mistake", "Add a mistake", { state: "open", basis: "reported", severity: 2, day }))}
      <div class="pills" role="group" aria-label="Show">${[["open", "Open"], ["possible", "Possible"], ["fixed", "Fixed"]].map(([k, w]) => html`<button data-set="mshow" data-value="${k}" aria-pressed="${String(show === k)}">${w} <i>${n(k)}</i></button>`)}</div>
      ${show === "possible" && html`<p class="when">Nothing here was shown in an interview. These are worth a check, no more.</p>`}
      <section class="panel">${some.length ? more(some, ui, "wrongs", 20, wrong) : empty({ open: "No open mistake. Miss something in practice and it lands here.", possible: "Nothing to check.", fixed: "Nothing worked off yet." }[show])}</section>`;
  },

  bank({ b, today: day, ui }) {
    const words = plain(ui.words ?? "").split(" ").filter(Boolean), topic = ui.btopic ?? "", from = ui.bfrom ?? "", all = b.all("drill").filter((d) => d.state !== "retired" && (!topic || d.topic === topic || d.also === topic) && (!from || (from === "asked") === wasAsked(b, d.id)) && words.every((w) => plain(`${d.text} ${b.get("topic", d.topic)?.name}`).includes(w))).map((d) => ({ d, s: schedule(b, d, day), asked: wasAsked(b, d.id) })).sort((x, y) => y.asked - x.asked || (x.s.due ?? "9").localeCompare(y.s.due ?? "9") || x.d.id.localeCompare(y.d.id));
    return html`${title("Question bank", "Questions that interviewers asked are marked. Everything else was only prepared for practice.", fresh("drill", "Add a question", { origin: "mine", state: "active", kind: "technical", level: 2 }))}
      <div class="tools bar"><label class="narrow">${icon("search")}<input type="search" data-find="words" value="${ui.words ?? ""}" placeholder="Search the questions" aria-label="Search the questions" autocomplete="off"></label>${choose("btopic", "Topic", topic, [["", "All"], ...[...b.all("topic")].sort((x, y) => x.name.localeCompare(y.name)).map((t) => [t.id, t.name])])}${choose("bfrom", "From", from, [["", "Anywhere"], ["asked", "Real interviews"], ["prepared", "Prepared"]])}</div>
      <section class="panel"><h2>${plural(all.length, "question")}</h2>${all.length ? more(all, ui, "banked", 25, ({ d, s, asked }) => html`<button class="row" data-open="${d.id}"><span class="grow"><b>${cut(d.text)}</b><small>${[b.get("topic", d.topic)?.name, s.tried ? (s.due ? `Back ${when(s.due, day)}` : null) : "Not practiced yet"].filter(Boolean).join(". ")}</small></span>${asked ? html`<span class="tag">Asked</span>` : s.score !== null && mark(s.score)}</button>`) : empty("Nothing matches.")}</section>`;
  },

  stories({ b, today: day, ui }) {
    const all = stories(b, day), cover = covering(b, day), none = cover.filter((c) => !c.ready.length), order = { ready: 0, needs_facts: 1, draft: 2 };
    return html`${title("Stories", "Built only from what is written down about your own experience. A story is ready when you say so, and only once its facts are settled.", fresh("story", "Add a story", { state: "draft" }))}
      <section class="panel">${all.length ? [...all].sort((x, y) => order[x.s.state] - order[y.s.state] || x.s.name.localeCompare(y.s.name)).map((x) => html`<button class="row" data-open="${x.id}"><span class="grow"><b>${x.s.name}</b><small>${[x.s.place, x.shows.slice(0, 4).map((t) => t.name).join(", "), x.heard.length ? `Heard by ${x.heard.map((h) => h.firm).join(", ")}` : null, x.tired ? "You lean on this one a lot" : null].filter(Boolean).join(". ")}</small></span><span class="tag ${x.s.state === "ready" ? "full" : x.s.state === "needs_facts" ? "work" : "maybe"}">${say(x.s.state)}</span></button>`) : empty("Tell Claude or ChatGPT about something you did, and ask it to save the story as a draft.")}</section>
      <section class="panel"><h2>What your stories cover</h2><p>${none.length ? `${plural(none.length, "quality", "qualities")} have no ready story yet.` : "Every quality has a ready story."}</p><div class="table flat"><table><thead><tr><th scope="col">Quality</th><th scope="col">Ready</th><th scope="col">In progress</th><th scope="col">Asked for by</th></tr></thead><tbody>${cover.map((c) => html`<tr><th scope="row"><button data-open="${c.id}"><b>${c.name}</b></button></th><td>${c.ready.join(", ") || html`<span class="flag">None</span>`}</td><td>${c.drafts.join(", ")}</td><td>${c.wanted.join(", ")}</td></tr>`)}</tbody></table></div></section>`;
  },

  cases({ b, today: day }) {
    const all = [...b.all("casework")].sort((x, y) => (y.day ?? "").localeCompare(x.day ?? ""));
    return html`${title("Case studies", "Work you did, from interviews, internships and clubs. Each says whose work it was and where it comes from.", fresh("casework", "Add a case", { origin: "practice", kind: "credit" }))}
      <section class="panel">${all.length ? all.map((c) => html`<button class="row" data-open="${c.id}"><span class="grow"><b>${c.name}</b><small>${[say(c.origin), c.part, c.outcome].filter(Boolean).join(". ")}</small></span><span class="tag">${say(c.kind, "casework")}</span></button>`) : empty("No case is written down yet.")}</section>
      <section class="panel"><h2>Practice a case</h2><p>Pick the time you have, then answer in a chat, where an assistant can push back.</p><div class="tools">${act("mock", "Private credit case", { format: "credit_case", minutes: 30 })}${act("mock", "Equity research pitch", { format: "equity_case", minutes: 15 })}</div></section>`;
  },

  mocks({ b, today: day, ui }) {
    const all = [...b.all("session")].filter((s) => s.state !== "dropped").sort((x, y) => y.day.localeCompare(x.day) || y.id.localeCompare(x.id)), planned = all.filter((s) => s.state === "planned"), done = all.filter((s) => s.state === "done");
    return html`${title("Mock interviews", "Practice only. Nothing here counts as an interview with an organization, and a mark is the view of whoever gave it.", act("mock", "Set up a mock interview", {}, true))}
      ${planned.length > 0 && html`<section class="panel"><h2>Set up, not done yet</h2>${planned.map((s) => sitting(b, s, day))}</section>`}
      <section class="panel"><h2>Done</h2>${done.length ? more(done, ui, "sat", 12, (s) => sitting(b, s, day)) : empty("No practice session is saved yet.")}</section>`;
  },

  progress({ b, today: day }) {
    const p = progressOf(b, day), top = Math.max(4, ...p.weeks.map((w) => w.n)), W = 560, H = 150, step = W / p.weeks.length, y = (n) => H - (n / top) * (H - 24);
    return html`${title("Progress", "Counts first. A share only appears from ten answers on, and nothing here predicts an offer.")}
      <div class="kpis"><div class="kpi"><span>Practice answers on your own</span><b>${p.practice}</b><small>${p.helped ? `${p.helped} more with help` : "None needed help"}</small></div><div class="kpi"><span>Sessions</span><b>${p.sessions}</b><small>Practice and mock interviews</small></div><div class="kpi"><span>Real questions written down</span><b>${p.real}</b><small>From ${plural(b.all("round").length, "interview")}</small></div><div class="kpi"><span>Answered well, last two weeks</span><b>${p.now.good}<i> of ${p.now.n}</i></b><small>${p.enough ? `${share(p.then.good, p.then.n)} in the two weeks before` : "Too few to compare yet"}</small></div></div>
      <section class="panel"><h2>Answers by week</h2><p>Only what you answered on your own, in practice.</p>${p.practice ? html`<svg class="weeks" viewBox="0 0 ${W} ${H + 26}" role="img" aria-label="Practice answers in each of the last six weeks. The table below has the numbers."><line x1="0" x2="${W}" y1="${H}" y2="${H}"/>${p.weeks.map((w, i) => { const x = i * step + step * 0.22, wide = step * 0.56, a = y(w.n), g = y(w.good); return html`<g>${w.n > w.good && html`<path class="rest" d="M${x} ${g - (w.good ? 2 : 0)}V${a + 4}q0-4 4-4h${wide - 8}q4 0 4 4V${g - (w.good ? 2 : 0)}z"/>`}${w.good > 0 && html`<path class="well" d="${w.n > w.good ? `M${x} ${H}V${g}h${wide}V${H}z` : `M${x} ${H}V${g + 4}q0-4 4-4h${wide - 8}q4 0 4 4V${H}z`}"/>`}<title>${date(w.from)} to ${date(w.to)}: ${w.good} of ${w.n} answered well</title>${w.n > 0 && html`<text x="${x + wide / 2}" y="${a - 6}">${w.n}</text>`}<text class="tick-label" x="${x + wide / 2}" y="${H + 18}">${date(w.from)}</text></g>`; })}</svg>
        <p class="legend"><span><i class="well"></i>Good or strong</span><span><i class="rest"></i>Below that</span></p><details><summary>See the numbers</summary><table><thead><tr><th scope="col">Week</th><th scope="col">Answers</th><th scope="col">Good or strong</th></tr></thead><tbody>${p.weeks.map((w) => html`<tr><th scope="row">${date(w.from)} to ${date(w.to)}</th><td>${w.n}</td><td>${w.good}</td></tr>`)}</tbody></table></details>` : empty("Your first practice session starts this chart.")}</section>
      <div class="split"><section class="panel"><h2>By kind of question</h2>${p.byKind.length ? html`<div class="table flat"><table><thead><tr><th scope="col">Kind</th><th scope="col">Answered well</th></tr></thead><tbody>${p.byKind.map((k) => html`<tr><th scope="row">${say(k.k, "drill")}</th><td>${share(k.good, k.n)}</td></tr>`)}</tbody></table></div>` : empty("No practice yet.")}</section>
        <section class="panel"><h2>What goes wrong</h2>${p.causes.length ? html`<p>Main cause of each open mistake. Every mistake counts once.</p>${p.causes.map((c) => html`<div class="row"><span class="grow"><b>${say(c.k, "mistake")}</b>${((n) => n > c.n && html`<small>Also played a part in ${n - c.n} more</small>`)(p.factors.find((f) => f.k === c.k)?.n ?? 0)}</span><span class="due">${c.n}</span></div>`)}` : empty("No open mistake.")}</section></div>
      <section class="panel"><h2>Real interviews</h2><p>What came after each one. This shows what happened, not why.</p>${p.rounds.length ? html`<div class="table flat"><table><thead><tr><th scope="col">Kind of interview</th><th scope="col">Rounds</th><th scope="col">Moved on</th><th scope="col">Ended</th></tr></thead><tbody>${p.rounds.map((r) => html`<tr><th scope="row">${say(r.k, "process")}</th><td>${r.n}</td><td>${r.on}</td><td>${r.ended}</td></tr>`)}</tbody></table></div>` : empty("No interview is written down yet.")}</section>`;
  },
};

const past = (r, day) => html`<button class="row" data-open="${r.id}"><span class="grow"><b>${r.firm?.name}, ${r.what.toLowerCase()}</b><small>${[date(r.day, day), r.with.map((p) => p.name).join(", "), r.outcome].filter(Boolean).join(". ")}</small></span><span class="due">${r.answers.length ? plural(r.answers.length, "question") : "No questions saved"}</span></button>`;
const sitting = (b, s, day) => { const v = sessionView(b, s); return html`<button class="row" data-open="${s.id}"><span class="grow"><b>${say(s.kind)}: ${say(s.format, "session").toLowerCase()}</b><small>${[date(s.day, day), v.coach ? `With ${v.coach.name}` : s.partner !== "alone" ? `With ${say(s.partner)}` : null, v.for, !v.judged && s.state === "done" ? "No marks were saved" : null].filter(Boolean).join(". ")}</small></span><span class="due">${s.state === "planned" ? min(s.minutes ?? 15) : v.alone ? `${v.good} of ${v.alone} good` : ""}</span></button>`; };

function brief(b, u, day, ui) {
  const x = briefing(b, u.application, day), set = buildSet(b, day, { format: "mixed", minutes: 30, application: u.application }), P = x.plan;
  return html`<section class="panel"><div class="title"><h2><button data-open="${x.role.id}">${x.firm.name}</button></h2>${P ? html`<button class="quiet" data-edit="process" data-id="${P.id}">Edit the plan</button>` : fresh("process", "Save a plan", { application: u.application, track: x.track })}</div>
      <p><b>${x.role.name}</b><br>${x.next?.day ? `${longDate(x.next.day)}${x.next.at ? `, ${time(x.next.at)}` : ""}. ` : ""}${x.status}.</p>
      <dl><dt>What it tests</dt><dd>${x.about}${!x.known && html` <span class="flag">This is a guess from the role’s name.</span>`}</dd>${P?.format && html`<dt>Format</dt><dd>${P.format}</dd>`}${P?.next && html`<dt>Next round</dt><dd>${P.next}</dd>`}${x.focus.length > 0 && html`<dt>Practice first</dt><dd>${list(x.focus)}</dd>`}</dl>
      <div class="tools">${act("run", "Practice for this", { ids: ids(fit(set, +ui.time || 15)), minutes: +ui.time || 15, application: u.application }, true)}${act("mock", "Mock interview", { application: u.application, format: PLANS[x.track].mix[0][0], minutes: 30 })}</div></section>
    ${x.missing.length > 0 && html`<section class="panel"><h2>What is missing</h2>${list(x.missing)}</section>`}
    <div class="split"><section class="panel"><h2>So far</h2>${x.past.length ? x.past.map((r) => html`<div class="note"><button class="quiet" data-open="${r.id}">${r.what}, ${date(r.day, day)}${r.with.length > 0 && `, with ${r.with.map((p) => p.name).join(", ")}`}</button>${r.r.covered && html`<p>${r.r.covered}</p>`}${r.answers.length > 0 && html`<ul>${r.answers.map((t) => html`<li>${t.a.words ?? t.drill.text} <small>${[say(t.a.wording, "answer"), t.score === null ? (t.asked || !t.a.result || t.a.result === "unclear" ? "How it went is not known" : say(t.a.result, "answer")) : SCORES[t.score]].join(". ")}</small></li>`)}</ul>`}${r.r.learned && html`<p><b>Take from it:</b> ${r.r.learned}</p>`}</div>`) : empty("Nothing has happened yet, or it was not written down.")}</section>
      <section class="panel"><h2>${x.ready.label}</h2><p>${x.ready.say}</p>${x.weak.map((t) => html`<button class="row" data-open="${t.id}"><span class="grow"><b>${t.name}</b><small>${t.why[0]}</small></span>${standing(t.status)}</button>`)}<p class="hint">${x.ready.means}</p></section></div>
    ${x.people.length > 0 && html`<section class="panel"><h2>People there</h2>${more(x.people, ui, "peers", 6, ({ p, said, interviewer }) => html`<div class="row"><button class="grow" data-open="${p.id}"><b>${p.name}</b><small>${[p.title, interviewer ? "Interviewed you" : null].filter(Boolean).join(". ")}</small>${said.slice(0, 2).map((n) => html`<small class="known">${n.kind === "advice" ? "Advice: " : ""}${cut(n.body, 260)}</small>`)}</button></div>`)}</section>`}
    ${(x.ask.length > 0 || x.avoid.length > 0 || x.asked.length > 0) && html`<div class="split"><section class="panel"><h2>Ask them</h2>${x.ask.length ? list(x.ask) : empty("No question is saved.")}</section><section class="panel"><h2>Do not repeat</h2>${x.avoid.length || x.asked.length ? list([...x.avoid, ...x.asked.map((q) => cut(q, 200))]) : empty("Nothing noted.")}</section></div>`}
    ${x.stories.length > 0 && html`<section class="panel"><h2>Stories that fit</h2>${x.stories.slice(0, 5).map((s) => html`<button class="row" data-open="${s.id}"><span class="grow"><b>${s.s.name}</b><small>${[s.shows.slice(0, 3).map((t) => t.name).join(", "), s.here ? `They heard it on ${date(s.here.day, day)}` : null].filter(Boolean).join(". ")}</small></span><span class="tag ${s.s.state === "ready" ? "full" : "maybe"}">${say(s.s.state)}</span></button>`)}</section>`}
    <section class="panel"><div class="title"><h2>About the organization</h2>${fresh("fact", "Add", { firm: x.firm.id, role: x.role.id, kind: "news", checked_day: day, certainty: "confirmed" })}</div>${x.facts.length ? x.facts.map((f) => html`<div class="note"><small>${[say(f.kind, "fact"), f.day && `published ${date(f.day, day)}`, `checked ${date(f.checked_day, day)}`].filter(Boolean).join(", ")}${f.stale && html` <b class="flag">Check again</b>`}</small><p>${f.body}</p><span class="tools">${f.url && html`<a href="${f.url}" target="_blank" rel="noopener noreferrer">Open the source</a>`}<button class="quiet" data-open="${f.id}">Edit</button></span></div>`) : empty("Nothing is saved. Ask an assistant to research the organization and save what it finds with links.")}</section>`;
}

// Panels --------------------------------------------------------------------
const head = (name, sub, chips) => html`<header><div><h2 tabindex="-1">${name}</h2>${sub && html`<p>${sub}</p>`}${chips && html`<div class="chips">${chips}</div>`}</div><button class="x" data-do="close" aria-label="Close">${icon("close")}</button></header>`;
const part = (name, body, tool) => html`<section><div class="title"><h3>${name}</h3>${tool && html`<div class="tools">${tool}</div>`}</div>${body}</section>`;
const pair = (rows) => html`<dl>${rows.filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;
const edit = (type, r, words = "Edit") => html`<button class="btn" data-edit="${type}" data-id="${r.id}">${words}</button>`;
const place = (b, t, day) => (t.real ? ((v) => `${v.firm?.name}, ${v.what.toLowerCase()}, ${date(t.day, day)}`)(roundView(b, t.round)) : `Practice, ${date(t.day, day)}`);
function judged(b, a) {
  const all = b.where("review", "answer", a.id).sort((x, y) => y.day.localeCompare(x.day) || y.id.localeCompare(x.id)), counts = graded(b, a).review;
  return all.map((r) => html`<div class="note"><small>${say(r.grader)}, ${date(r.day)}${r.rubric && `, ${r.rubric}`}</small><p>${mark(r.score)}${r.stands !== "yes" && html` <s>${say(r.stands)}</s>`}</p>${MARKS.some((k) => r[k] !== null) && html`<small>${MARKS.filter((k) => r[k] !== null).map((k) => `${TYPES.review.fields[k].label}: ${r[k]}`).join(". ")}</small>`}${(r.words ?? r.note) && html`<p>${r.words ?? r.note}</p>`}${r.why && html`<small>${r.why}</small>`}${r.stands === "yes" && r.grader !== "interviewer" && html`<button class="quiet" data-quick="dispute" data-given="${JSON.stringify({ review: r.id })}">This mark is wrong</button>`}${r.id === counts && all.length > 1 && html`<small>This is the one that counts.</small>`}</div>`);
}
const answer = (b, t, day, name) => html`<div class="note"><small>${name ?? place(b, t, day)}${t.real ? "" : `, ${say(t.a.help).toLowerCase()}`}${t.a.seconds ? `, ${Math.max(1, Math.round(t.a.seconds / 60))} min` : ""}</small>${name && html`<p><button data-open="${t.drill.id}"><b>${cut(t.a.words ?? t.drill.text, 200)}</b></button></p>`}${t.real && html`<small>${say(t.a.wording, "answer")}</small>`}<p>${t.real && !t.asked ? (t.a.result && t.a.result !== "unclear" ? say(t.a.result, "answer") : "How it went is not known") : mark(t.score)}${t.by === "me" && t.real && html` <small>Your own view</small>`}</p>${t.a.said && html`<p>${t.a.said}</p>`}${t.a.fix && html`<p><b>The right reasoning:</b> ${t.a.fix}</p>`}${t.a.better && html`<p><b>A better answer:</b> ${t.a.better}</p>`}${t.a.next && html`<p><b>Next exercise:</b> ${t.a.next}</p>`}<details><summary>Marks</summary>${judged(b, t.a)}${!b.where("review", "answer", t.a.id).length && html`<p>Nobody has marked this answer.</p>`}</details><button class="quiet" data-edit="answer" data-id="${t.a.id}">Edit</button></div>`;

const PANELS = {
  drill({ b, today: day }, r) {
    const tries = [...triesOf(b, r.id)].reverse(), s = schedule(b, r, day), asked = tries.filter((t) => t.asked), slips = mistakes(b, day).filter((m) => m.own.includes(r.id)), like = [...new Set([r.variant, ...b.where("drill", "variant", r.id).map((d) => d.id), ...(r.variant ? b.where("drill", "variant", r.variant).map((d) => d.id) : [])])].filter((id) => id && id !== r.id).map((id) => b.get("drill", id)).filter(Boolean);
    return html`${head(r.text, [b.get("topic", r.topic)?.name, b.get("topic", r.also)?.name, `about ${plural(minutesOf(r), "minute")}`].filter(Boolean).join(", "), asked.length ? html`<b>Asked by ${[...new Set(asked.map((t) => roundView(b, t.round).firm?.name))].join(", ")}</b>` : html`<span class="tag maybe">${say(r.origin, "drill")}</span>`)}
      <div class="tools">${act("run", "Practice now", { ids: r.id }, true)}${act("chat", "Practice in a chat", { ids: r.id, minutes: Math.max(5, minutesOf(r)) })}${edit("drill", r)}</div>
      ${part("When it comes back", html`<p>${s.tried ? `${s.due && s.due <= day ? `Due now, since ${date(s.due, day)}` : `${s.why ?? "Not judged yet"}${s.due ? `. Back on ${date(s.due, day)}, ${when(s.due, day)}` : ""}`}. ${s.good} of ${s.alone} answered well on your own.` : "You have not practiced this yet."}</p>`)}
      ${part("Answer key", html`<details><summary>Show what a good answer covers</summary><p>${r.points ?? "Nothing is written down yet."}</p>${r.model && html`<p><b>Model answer:</b> ${r.model}</p>`}</details>`)}
      ${slips.length > 0 && part("Mistakes", slips.map(wrong))}
      ${part("Your answers", tries.length ? tries.map((t) => answer(b, t, day)) : empty("None yet."))}
      ${like.length > 0 && part("Other versions", like.map((d) => html`<button class="row" data-open="${d.id}"><span class="grow"><b>${cut(d.text)}</b></span></button>`))}`;
  },
  topic({ b, today: day }, r) {
    const t = topics(b, day).find((x) => x.id === r.id), has = b.where("drill", "topic", r.id).filter((d) => d.state !== "retired"), set = fit(queue(b, day, { topic: r.id }).length ? queue(b, day, { topic: r.id }) : buildSet(b, day, { topic: r.id, minutes: 15 }), 15), told = stories(b, day).filter((s) => s.shows.some((x) => x.topic === r.id));
    return html`${head(r.name, r.about ?? say(r.kind), html`${standing(t.status)}${t.near.length > 0 && html`<span>${t.near.map((n) => n.u.firm_name).slice(0, 3).join(", ")}</span>`}`)}
      <div class="tools">${set.length > 0 && html`${act("run", "Practice this topic", { ids: ids(set) }, true)}${act("chat", "Practice in a chat", { ids: ids(set), minutes: 15 })}`}${edit("topic", r)}</div>
      ${part("Where you stand", html`<p>${t.proof}.${t.helped ? ` ${plural(t.helped, "answer")} with help or without a mark do not count.` : ""}</p>`)}
      ${t.mistakes.length > 0 && part("Mistakes", t.mistakes.map(wrong))}
      ${r.kind === "behavioral" && part("Stories", told.length ? told.map((s) => html`<button class="row" data-open="${s.id}"><span class="grow"><b>${s.s.name}</b><small>${say(s.s.state)}</small></span></button>`) : empty("No story shows this yet."))}
      ${part("Questions", has.length ? has.map((d) => { const s = schedule(b, d, day); return html`<button class="row" data-open="${d.id}"><span class="grow"><b>${cut(d.text)}</b><small>${s.tried ? `${s.good} of ${s.alone} answered well` : "Not practiced yet"}</small></span>${wasAsked(b, d.id) && html`<span class="tag">Asked</span>`}</button>`; }) : empty("No question is saved."), fresh("drill", "Add", { topic: r.id, origin: "mine", state: "active", kind: r.kind === "behavioral" ? "behavioral" : "technical", level: 2 }))}`;
  },
  mistake({ b, today: day }, r) {
    const m = mistakes(b, day).find((x) => x.id === r.id), at = new Map(answered(b).map((t) => [t.id, t])), times = b.where("slip", "mistake", r.id).map((s) => at.get(s.answer)).filter(Boolean), set = fit(queue(b, day, { topic: m?.topic ?? undefined }), 15);
    return html`${head(r.what, [m?.topic_name, say(r.basis, "mistake")].filter(Boolean).join(". "))}
      <div class="tools">${set.length > 0 && html`${act("run", "Practice this", { ids: ids(set) }, true)}${act("chat", "Practice in a chat", { ids: ids(set), minutes: 15 })}`}${edit("mistake", r)}</div>
      ${part("Where it stands", pair([["State", { open: "Open", improving: "Improving", fixed: "Fixed" }[m?.state]], ["To fix it", m?.need], ["Why it matters", m?.why.length > 0 && list(m.why)], ["Causes", m?.causes.map((k) => say(k, "mistake")).join(", ")]]), html`${r.state === "open" && html`<button class="quiet" data-do="settle" data-id="${r.id}">Mark as settled</button>`}`)}
      ${(r.fix || r.next) && part("How to fix it", pair([["The right reasoning", r.fix], ["Next exercise", r.next]]))}
      ${part("When it happened", times.length ? times.map((t) => html`<button class="row" data-open="${t.drill.id}"><span class="grow"><b>${cut(t.a.words ?? t.drill.text)}</b><small>${place(b, t, day)}</small></span></button>`) : html`<p>First seen ${date(r.day, day)}.</p>`)}${r.source && part("Source", html`<p>${r.source}</p>`)}`;
  },
  round({ b, today: day }, r) {
    const v = roundView(b, r);
    return html`${head(`${v.firm?.name}, ${v.what.toLowerCase()}`, [date(v.day, day), v.role?.name].filter(Boolean).join(", "), html`<span class="tag">${say(r.record)}</span><span>${v.outcome}</span>`)}
      <div class="tools"><button class="btn main" data-quick="asked" data-given="${JSON.stringify({ round: r.id })}">Add a question they asked</button><button class="btn" data-quick="feedback" data-given="${JSON.stringify({ round: r.id })}">Add feedback</button>${edit("round", r)}</div>
      ${part("What happened", pair([["With", v.with.length > 0 && v.with.map((p) => html`<button class="quiet" data-open="${p.id}">${p.name}</button> `)], ["Covered", r.covered], ["How it felt", [r.felt && say(r.felt), r.felt_note].filter(Boolean).join(". ")], ["Take from it", r.learned], ["What is missing", r.gaps && html`<span class="flag">${r.gaps}</span>`]]))}
      ${part("Questions they asked", v.answers.length ? v.answers.map((t) => answer(b, t, day, t.a.turn ? `Question ${t.a.turn}` : "Question")) : empty("None was written down."))}
      ${part("Feedback", v.feedback.length ? v.feedback.map((f) => html`<div class="note"><small>${f.grader === "interviewer" ? (f.certainty === "confirmed" ? "The interviewer, in these words" : "The interviewer, as you reported it") : `${say(f.grader)}’s view, not the interviewer’s`}</small><p>${f.words ?? f.note}</p></div>`) : empty("The interviewer gave none that was written down."))}
      ${r.source && part("Source", html`<p>${r.source}</p>`)}`;
  },
  session({ b, today: day }, r) {
    const v = sessionView(b, r), plan = (r.plan ?? "").split(",").map((x) => b.get("drill", x.trim())).filter(Boolean);
    return html`${head(`${say(r.kind)}: ${say(r.format, "session").toLowerCase()}`, [date(r.day, day), v.coach ? `with ${v.coach.name}` : r.partner !== "alone" ? `with ${say(r.partner)}` : null, v.for].filter(Boolean).join(", "), html`<span class="tag">${r.state === "planned" ? "Not done yet" : "Practice, not a real interview"}</span>`)}
      <div class="tools">${r.state === "planned" && html`${act("chat", "Open in a chat", { session: r.id }, true)}${act("run", "Practice here", { ids: plan.map((d) => d.id).join(), session: r.id })}`}${edit("session", r)}</div>
      ${r.state === "planned" && part("Questions", plan.length ? plan.map((d) => question({ id: d.id, drill: d, minutes: minutesOf(d), topic: b.get("topic", d.topic)?.name })) : empty("None picked."))}
      ${r.state === "done" && part("How it went", html`${r.note && html`<p>${r.note}</p>`}${pair([["On your own", v.alone > 0 && `${v.good} of ${v.alone} good or strong`], ...MARKS.filter((k) => v.marks[k] !== null).map((k) => [TYPES.review.fields[k].label, `${v.marks[k]} of 4 on average`]), ["Marking guide", r.rubric], ["Minutes", r.spent], ["Source", r.source]])}${!v.answers.length && !r.note && html`<p>Nothing was written down about it.</p>`}`)}
      ${v.answers.length > 0 && part("Answers", v.answers.map((t) => answer(b, t, day, t.a.turn ? `Question ${t.a.turn}` : "Question")))}`;
  },
  story({ b, today: day }, r) {
    const v = stories(b, day).find((x) => x.id === r.id) ?? { shows: [], heard: [], told: 0 };
    return html`${head(r.name, [r.place, r.period].filter(Boolean).join(", "), html`<span class="tag ${r.state === "ready" ? "full" : r.state === "needs_facts" ? "work" : "maybe"}">${say(r.state)}</span>${v.shows.map((t) => html`<button class="quiet" data-open="${t.topic}">${t.name}</button>`)}`)}
      <div class="tools">${r.state !== "ready" ? act("ready", "Mark as ready", { id: r.id }, !r.confirm) : ""}${act("chat", "Practice telling it", { story: r.id })}${edit("story", r)}</div>
      ${r.confirm && part("Settle this first", html`<p class="flag">${r.confirm}</p>`)}
      ${r.brief && part("Short version", html`<p>${r.brief}</p>`)}
      ${part("The story", pair([["Situation", r.situation], ["Task", r.task], ["What you did", r.actions], ["Result", r.result], ["What you learned", r.lessons], ["Numbers", r.numbers], ["Follow-ups", r.follow], ["Suits", r.fits]]))}
      ${r.full_text && part("Full version", html`<p>${r.full_text}</p>`)}
      ${part("What it shows", v.shows.length ? v.shows.map((t) => html`<div class="row"><button class="grow" data-open="${t.topic}"><b>${t.name}</b><small>${["", "A little", "Well", "Very well"][t.fit]}</small></button><button class="quiet" data-do="archive" data-type="story_topic" data-id="${t.id}">Remove</button></div>`) : empty("Not linked to any quality."), fresh("story_topic", "Add", { story: r.id, fit: 2 }))}
      ${part("Who has heard it", v.heard.length ? list(v.heard.map((h) => `${[h.firm, h.who.join(", ")].filter(Boolean).join(": ")}, ${date(h.day, day)}`)) : empty(v.told ? "Only told in practice so far." : "Nobody that is written down."))}
      ${r.evidence && part("Evidence", html`<p>${r.evidence}</p>`)}`;
  },
};
export const showPrep = (s, type, r) => PANELS[type]?.(s, r) ?? null;

// Practicing on the site: answer, look, judge yourself. One question at a time.
export function running({ b, run, today: day }) {
  const x = b.get("drill", run.ids[run.at]), n = run.ids.length;
  if (!x) {
    const good = run.done.filter((d) => d.score >= 3 && d.help === "alone").length;
    return html`${head("Done", `${good} of ${run.done.length} answered well on your own`)}<section><p>${run.done.length ? "Saved. What you missed comes back tomorrow, and good answers move further away." : "Nothing was saved."}</p>${run.done.map((d) => html`<div class="row"><span class="grow"><b>${cut(b.get("drill", d.id)?.text)}</b><small>${say(d.help)}</small></span>${mark(d.score)}</div>`)}<div class="tools"><button class="btn main" data-do="close">Close</button></div></section>`;
  }
  const again = mistakes(b, day).filter((m) => m.m.state === "open" && m.own.includes(x.id)), hint = x.points?.split(/(?<=\.)\s/)[0];
  return html`${head(`Question ${run.at + 1} of ${n}`, b.get("topic", x.topic)?.name)}
    <section><p class="asked">${x.text}</p>
      ${!run.open ? html`<p>Say your answer out loud, as you would to an interviewer.</p>${run.hinted && html`<p class="note"><b>Hint:</b> ${hint}</p>`}
        <label class="mini sure"><span>How sure are you?</span><select data-run="confidence"><option value="">Skip</option>${["1, guessing", "2", "3, fairly sure", "4", "5, certain"].map((w, i) => html`<option value="${i + 1}" ${run.confidence === String(i + 1) && html`selected`}>${w}</option>`)}</select></label>
        <div class="tools">${act("reveal", "I have answered", { help: run.hinted ? "hint" : "alone" }, true)}${!run.hinted && hint && act("hint", "Give me a hint")}${act("reveal", "Show me the answer", { help: "shown" })}${act("skip", "Skip")}</div>`
      : html`<p><b>A good answer covers:</b> ${x.points ?? "Nothing is written down yet. Judge it as an interviewer would."}</p>${x.model && html`<p>${x.model}</p>`}
        <label class="wide"><span>What went wrong, if anything</span><input data-run="wrong" maxlength="300" value="${run.wrong ?? ""}" autocomplete="off"></label>
        <label class="mini sure"><span>Main cause</span><select data-run="cause">${MISTAKES.map((k) => html`<option value="${k}" ${(run.cause ?? "knowledge") === k && html`selected`}>${say(k, "mistake")}</option>`)}</select></label>
        ${again.length > 0 && html`<label class="mini sure"><input type="checkbox" data-run="same" ${run.same && html`checked`}><span>The same mistake as before: ${cut(again[0].m.what, 90)}</span></label>`}
        <h3>How was it?</h3>${run.help === "shown" && html`<p>You saw the answer first, so this is saved as partly right at most.</p>`}
        <div class="tools">${[[0, "Missed"], [1, "Major gaps"], [2, "Partly right"], [3, "Good"], [4, "Strong"]].filter(([k]) => run.help !== "shown" || k <= 2).map(([k, w]) => act("rate", w, { score: k }))}</div>`}
    </section>`;
}
// What an answer given here becomes. The first one opens the session, the rest belong to it.
export function runChanges(b, run, score, today) {
  const add = (type, set, as) => ({ do: "add", type, set, as }), id = run.ids[run.at], out = [], same = run.same && mistakes(b, today).find((m) => m.m.state === "open" && m.own.includes(id)), secs = Math.round((run.stopped - run.began) / 1000);
  if (!run.session) out.push(add("session", { kind: "practice", format: run.format ?? "drill", state: "done", day: today, minutes: run.minutes ?? null, partner: "alone", application: run.application || null, rubric: "guide-1", source: "Practiced on the website" }, "sat"));
  const session = run.session ?? "@sat";
  out.push(add("answer", { drill: id, session, day: today, turn: run.done.length + 1, help: run.help, hints: run.hinted ? 1 : null, confidence: run.confidence ? +run.confidence : null, seconds: run.help !== "shown" && secs > 0 && secs < 3600 ? secs : null, certainty: "reported", source: "Practiced on the website" }, "ans"), add("review", { answer: "@ans", grader: "me", rubric: "guide-1", score: run.help === "shown" ? Math.min(2, score) : score, day: today, stands: "yes", certainty: "reported", source: "Practiced on the website" }));
  if (same) out.push(add("slip", { mistake: same.id, answer: "@ans" }));
  else if (run.wrong?.trim()) out.push(add("mistake", { what: run.wrong.trim(), kind: run.cause ?? "knowledge", topic: b.get("drill", id).topic, drill: id, severity: 2, basis: "reported", day: today, state: "open", source: "Practiced on the website" }, "bad"), add("slip", { mistake: "@bad", answer: "@ans" }));
  return out;
}

export const showHandoff = (text, what, name = "Practice in a chat") => html`${head(name, "Copy this, then paste it into ChatGPT, Claude or Gemini.")}<section><textarea class="key plainkey" rows="14" readonly aria-label="Text to paste">${text}</textarea><div class="tools"><button class="btn main" data-do="copy" data-kind="chat">Copy</button><button class="btn" data-do="close">Close</button></div><p class="hint">${what ?? "The questions come with their record numbers, so an assistant that reaches your CRM can save the results itself. Nothing is sent from here."}</p></section>`;
export const storyHandoff = (b, r) => [`Help me practice telling this story in an interview: ${r.name} (${r.id} in JonahOS Capital).`, "Ask me an interview question it would answer, let me tell it out loud, then press me on what I did myself and how I know the result. Use only the facts below. If something is missing, ask me and do not fill it in. Keep my own way of speaking.", "", ...[["Situation", r.situation], ["Task", r.task], ["What I did", r.actions], ["Result", r.result], ["What I learned", r.lessons], ["Numbers with proof", r.numbers], ["Not confirmed yet, so do not use as fact", r.confirm]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].join("\n");
export const chatText = (b, o) => handoff(b, o);
export const pickSet = (b, day, list) => { const now = new Map(queue(b, day).map((x) => [x.id, x])); return list.map((id) => { const d = b.get("drill", id); return d && (now.get(id) ?? { id, drill: d, minutes: minutesOf(d), topic: b.get("topic", d.topic)?.name, why: null }); }).filter(Boolean); };
export { buildSet, roleName };
