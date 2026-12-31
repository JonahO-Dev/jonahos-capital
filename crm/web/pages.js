// The pages. Each is a plain function from the records to what is shown.
import { ORDER, STAGES, say, plain } from "../shared/model.js";
import { ENOUGH, applicationFor, calendar, gap, mainCycle, opportunities, outreach, peopleAt, progress, promises, range, shift, stagesOf, todo, when } from "../shared/views.js";
import { LEVEL, coverage, introductions, nextDate, relationMap, stalled } from "../shared/network.js";
import { compareApps, followUps, sideBySide, warmth } from "../shared/numbers.js";
import { keeping, material, standing, week } from "../shared/relations.js";
import { pending } from "../shared/pending.js";
import { limitsView, testsView } from "./plan.js";
import { ago, date, dayBlock, empty, html, icon, longDate, plural, status, time, weekDate, who } from "./ui.js";

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const count = (n, one, many) => `${NUMBERS[n] ?? n} ${n === 1 ? one : many ?? one + "s"}`;
const going = ["submitted", "assessment", "interview", "offer"];
export const title = (name, lede, tools) => html`<div class="title"><div><h1>${name}</h1><p>${lede}</p></div>${tools && html`<div class="tools">${tools}</div>`}</div>`;
export const pills = (name, now, list) => html`<div class="pills" role="group" aria-label="Show">${list.map(([code, words, n]) => html`<button data-set="${name}" data-value="${code}" aria-pressed="${String(now === code)}">${words}${n !== undefined && html` <i>${n}</i>`}</button>`)}</div>`;
export const choose = (name, words, now, list) => html`<label class="mini"><span>${words}</span><select data-pick="${name}">${list.map(([v, w]) => html`<option value="${v}" ${v === now && html`selected`}>${w}</option>`)}</select></label>`;
const toggle = (name, now, list) => html`<div class="toggle" role="group" aria-label="View">${list.map(([v, w]) => html`<button data-set="${name}" data-value="${v}" aria-pressed="${String(now === v)}">${w}</button>`)}</div>`;
// A box that narrows the page it is on. The one at the top of the site searches everything.
export const narrow = (name, ui, words) => html`<label class="narrow">${icon("search")}<input type="search" data-find="${name}" value="${ui[name] ?? ""}" placeholder="${words}" aria-label="${words}" autocomplete="off"></label>`;
export const matches = (ask, ...parts) => { const words = plain(ask).split(" ").filter(Boolean), text = plain(parts.filter(Boolean).join(" ")); return words.every((w) => text.includes(w)); };
const cycles = (b, now) => choose("cycle", "Cycle", now, [["", "All"], ...b.all("cycle").map((c) => [c.id, c.name])]);
const cycleOf = (b, ui) => ui.cycle ?? mainCycle(b)?.id ?? "";
export const some = (list, ui, key, n, draw) => html`${(ui[key] ? list : list.slice(0, n)).map(draw)}${list.length > n && html`<button class="quiet" data-flip="${key}">${ui[key] ? "Show fewer" : `Show all ${list.length}`}</button>`}`;

// What was saved without him. Opening one shows the record it is about, not the bare step.
const ABOUT = ["stage", "application", "role", "reply", "attempt", "meeting_person", "person", "assessment", "meeting", "promise", "task", "intro", "note", "firm"];
function aboutWhat(b, ids) {
  for (const type of ABOUT) for (const id of ids) {
    const r = b.get(type, id), app = r && (type === "application" ? r : type === "stage" ? b.get("application", r.application) : null);
    if (r) return app?.role ?? (["reply", "attempt", "meeting_person"].includes(type) || (type === "note" && r.person) ? r.person : id);
  }
  return null;
}
const from = (n) => { const mail = n.who === "mail" && /^Source: Email, (.+? \d{4}): (.*)$/s.exec(n.reason ?? ""); return mail ? `Email of ${mail[1].replace(/, \d{4}$/, "")}: “${mail[2]}”` : `${who(n.who)}, ${ago(n.at)}${n.reason ? `. ${n.reason.replace(/^Source: /, "")}` : ""}`; };
const newsRow = (b, n) => { const id = aboutWhat(b, n.ids), words = html`<b>${n.summary}</b><small>${from(n)}</small>`; return html`<div class="row">${id ? html`<button class="grow" data-open="${id}">${words}</button>` : html`<span class="grow">${words}</span>`}<button class="quiet" data-do="undo" data-seq="${n.seq}" aria-label="Undo: ${n.summary}">Undo</button></div>`; };

export function today({ b, today: day, ui, settings, news = [] }) {
  if (!ORDER.some((type) => b.all(type).length)) return html`${title("Today", "This copy is empty.")}<section class="panel ask"><h2>${settings.records === "made-up" ? "Try it with made-up records" : "Add your first record"}</h2><p>${settings.records === "made-up" ? "Invented contacts, organizations and a full pipeline, so you can click through everything before your real records move in." : "Start with a person, a role or an organization."}</p><div class="tools">${settings.records === "made-up" && html`<button class="btn main" data-do="wipe">Load made-up records</button>`}<button class="btn" data-do="add">Add a record</button></div><p id="progress" role="status"></p></section>`;
  const list = todo(b, day), [first, ...rest] = list, p = promises(b, day), soon = calendar(b, day, shift(day, 21)), on = new Set(b.all("cycle").filter((c) => c.active).map((c) => c.id));
  // Earlier cycles stay in the Pipeline. This page is about the ones still open, and about
  // recruiting, so events and campus jobs are left out. An offer he took is no longer "with an offer".
  const apps = b.all("application").filter((a) => { const r = b.get("role", a.role); return r && !["event", "campus"].includes(r.kind) && (!r.cycle || on.has(r.cycle)); }), took = (a) => b.where("stage", "application", a.id).some((s) => s.stage === "accepted"), n = (code) => apps.filter((a) => a.status === code && !(code === "offer" && took(a))).length;
  const ahead = calendar(b, day, shift(day, 200)).filter((x) => x.tone === "interview" && x.busy), next = ahead[0], mail = outreach(b, { cycle: mainCycle(b)?.id });
  const asked = pending(b, day).filter((q) => q.level !== "low"), late = p.mine.filter((x) => x.late).length, waiting = p.owe.length + late + asked.length;
  const w = week(b, day), write = [...w.loop, ...w.moment, ...w.due];
  const others = [["interview", "in interviews"], ["assessment", "with an assessment"], ["offer", "with an offer"]].filter(([c]) => n(c)).map(([c, w]) => `${n(c)} ${w}`), yes = apps.filter((a) => a.status === "offer" && took(a)).length;
  if (yes) others.push(`${yes} accepted`);
  return html`<p class="when">${longDate(day)}</p>
    ${title("Today", `${list.length ? `${count(list.length, "thing", "things")} on your list.` : "Your list is clear."}${next ? ` Your next interview is ${when(next.day, day)}.` : ""}`)}
    <div class="kpis">
      <button class="kpi" data-go="pipeline"><span>Pending applications</span><b>${n("submitted")}</b>${mix(going.map((c) => [c, n(c)]))}<small>Also ${others.length ? others.join(", ") : "nothing in progress"}</small></button>
      <button class="kpi" data-go="pipeline"><span>Interviews ahead</span><b>${ahead.length}</b><small>${next ? `Next: ${next.title.split(", ")[0]}, ${date(next.day, day)}` : "None scheduled"}</small></button>
      <button class="kpi" data-go="insights"><span>People who replied to email</span><b>${mail.n >= ENOUGH ? Math.round((100 * mail.replied) / mail.n) + "%" : mail.replied}</b><small>${mail.replied} of ${mail.n} people, and ${mail.met} became conversations</small></button>
      <button class="kpi" data-go="${p.owe.length ? "people" : "questions"}" ${p.owe.length > 0 && html`data-filter="reply"`}><span>Waiting on you</span><b>${waiting}</b><small>${[p.owe.length && plural(p.owe.length, "reply", "replies"), late && plural(late, "promise"), asked.length && plural(asked.length, "question")].filter(Boolean).join(", ") || "All caught up"}</small></button>
    </div>
    <div class="split">
      ${first
        ? html`<section class="feature"><p>First priority${first.day ? `, ${date(first.day, day)}` : ""}</p><h2>${first.title}</h2><p>${first.why}.</p><button class="btn" data-open="${first.id}">${first.type === "question" ? "Decide" : "Open"}</button></section>`
        : html`<section class="feature"><p>First priority</p><h2>You are clear for today</h2><p>Add a role or a person to keep things moving.</p><button class="btn" data-do="add">Add a record</button></section>`}
      <section class="panel"><p class="label">Next interview</p>${next
        ? html`<h2>${next.title.split(", ")[0]}</h2><p><b>${weekDate(next.day)}${next.at && `, ${time(next.at)}`}</b><br>${next.title.split(", ").slice(1).join(", ")}, ${next.what.toLowerCase()}</p>${next.clash && html`<p class="flag">Overlaps with ${next.clash}</p>`}<div class="tools">${((a) => a && html`<button class="btn" data-set="brief" data-value="${a.id}" data-to="next">Prepare for it</button>`)(b.get("application", next.id) ?? applicationFor(b, next.id))}<button class="quiet" data-open="${next.id}">Open the role</button></div>`
        : empty("No interview is scheduled.")}</section>
    </div>
    ${news.length > 0 && html`<section class="panel news"><div class="title"><h2>New since you last looked</h2><button class="quiet" data-do="seen">Clear the list</button></div><p>Saved for you from your email and your chats with assistants.</p>${some(news, ui, "fresh", 5, (n) => newsRow(b, n))}</section>`}
    <div class="split">
      <section class="panel"><h2>Action list</h2>${rest.length ? some(rest, ui, "acts", 6, (t) => action(t, day)) : empty("Nothing else is due.")}</section>
      <section class="panel"><h2>Dates to watch</h2>${soon.length ? some(soon, ui, "dates", 6, (x) => html`<button class="row" data-open="${x.id}">${dayBlock(x.day)}<span class="grow"><b>${x.title.split(", ")[0]}</b><small>${[x.title.split(", ").slice(1).join(", "), x.at && time(x.at, x.zone)].filter(Boolean).join(". ")}</small>${x.clash && html`<small class="flag">Overlaps with ${x.clash}</small>`}</span>${status(x.tone, x.what)}</button>`) : empty("Nothing dated in the next three weeks.")}</section>
    </div>
    ${write.length > 0 && html`<section class="panel"><div class="title"><h2>People to write to</h2><button class="quiet" data-set="keep" data-value="week">See ${write.length > 3 ? `all ${write.length}` : "what to say"}</button></div>${write.slice(0, 3).map((x) => html`<button class="row" data-open="${x.id}"><span class="grow"><b>${x.p.name}</b><small>${x.why[0].say}</small></span>${bond(x.p)}</button>`)}</section>`}
    ${asked.length > 0 && html`<section class="panel"><div class="title"><h2>Waiting for your answer</h2><button class="quiet" data-go="questions">See all ${asked.length}</button></div>${asked.slice(0, 3).map((q) => askRow(q, day))}</section>`}`;
}
const action = (t, day) => html`<div class="row">${t.done ? html`<button class="tick" data-do="finish" data-id="${t.id}" aria-label="Mark done: ${t.title}">${icon("offer")}</button>` : html`<span class="tick none"></span>`}<button class="grow" data-open="${t.open ?? t.id}"><b>${t.title}</b><small>${t.why}</small></button>${t.day && html`<span class="due">${date(t.day, day)}</span>`}</div>`;
// One bar split by status. Its numbers are written beside it.
function mix(parts) {
  const all = parts.reduce((s, [, n]) => s + n, 0);
  let x = 0;
  return all ? html`<svg class="mix" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">${parts.map(([code, n]) => { const r = html`<rect data-st="${code}" x="${x}" width="${(100 * n) / all}" height="8"/>`; x += (100 * n) / all; return r; })}</svg>` : null;
}

const SHOW = { all: "All", going: "In progress", plan: "Not applied", rejected: "Rejected", closed: "Closed" };
export function pipeline({ b, today: day, ui }) {
  const cycle = cycleOf(b, ui), jobs = (ui.kind ?? "job") === "job", view = ui.view ?? "board", ask = ui.role ?? "", type = ui.type ?? "", views = toggle("view", view, [["board", "Board"], ["table", "Table"], ["limits", "Limits"], ["tests", "Tests"]]);
  if (jobs && view === "limits") return html`${title("Application pipeline", "Some organizations let you apply only a few times each cycle. This is what you have used, and the best use of what is left.", views)}${limitsView({ b, today: day, ui })}`;
  if (jobs && view === "tests") return html`${title("Application pipeline", "Every test an organization asked for, and the results you may be able to use again.", views)}${testsView({ b, today: day, ui })}`;
  const roles = b.all("role").filter((r) => (r.kind === "job") === jobs && (!cycle || r.cycle === cycle) && (!type || b.get("firm", r.firm)?.kind === type) && (!ask || matches(ask, b.get("firm", r.firm)?.name, r.name, r.office, r.team, r.division, r.requisition)));
  const ranked = new Map(jobs ? opportunities(b, day).map((o) => [o.id, o]) : []), warm = {};
  const rows = roles.map((r) => {
    const a = applicationFor(b, r.id), o = ranked.get(r.id), steps = a ? stagesOf(b, a.id).filter((x) => x.state !== "canceled") : [], last = steps.at(-1), n = nextDate(b, r, day), code = a?.status ?? "planned";
    const now = last?.stage === "interview" ? (last.state === "invited" ? "Invited, no date yet" : `${say(last.round ?? "interview")} ${last.state === "done" ? "done " : ""}${date(b.day(last), day)}`) : ["assessment", "case"].includes(last?.stage) && last.state !== "done" ? "Assessment to finish" : code === "offer" ? "Your decision" : last && !["submitted", "receipt"].includes(last.stage) ? `${["assessment", "case"].includes(last.stage) ? `${STAGES[last.stage].say} done` : STAGES[last.stage].say} ${date(last.day, day)}` : "";
    const why = !going.includes(code) && !o ? (r.eligible === "no" ? "Not eligible" : code === "planned" && jobs ? "Closed or no applications left" : "") : "";
    return { id: r.id, a, code, o, firm: b.get("firm", r.firm)?.name ?? "", name: r.name, office: r.office, sent: a?.sent_day, now: now || why, next: n, warm: (warm[r.firm] ??= peopleAt(b, r.firm).filter((p) => LEVEL[p.strength] >= 2).length), group: code === "planned" || code === "joined" ? "plan" : going.includes(code) ? "going" : code };
  });
  const order = ["offer", "interview", "assessment", "submitted", "joined", "planned", "rejected", "closed"], sorted = [...rows].sort((x, y) => order.indexOf(x.code) - order.indexOf(y.code) || (y.o?.score ?? -1) - (x.o?.score ?? -1) || (y.sent ?? "").localeCompare(x.sent ?? "") || x.firm.localeCompare(y.firm));
  const n = (g) => rows.filter((r) => r.group === g).length, open = rows.filter((r) => r.o).length, kinds = [...new Set(b.all("firm").map((f) => f.kind).filter(Boolean))].sort();
  const controls = html`${cycles(b, cycle)}${toggle("kind", jobs ? "job" : "program", [["job", "Jobs"], ["program", "Programs and events"]])}${jobs && views}`;
  const card = (r) => html`<button class="card" data-open="${r.id}"><b>${r.firm}</b><span>${r.name}</span><small>${[r.office, r.o ? r.o.reasons.slice(0, 2).join(". ") : r.now || (r.sent && `Submitted ${date(r.sent, day)}`)].filter(Boolean).join(". ")}</small>${r.o && html`<progress max="100" value="${r.o.score}" aria-label="Priority ${r.o.score} of 100"></progress>`}</button>`;
  const NONE = { planned: "No open roles to apply to.", submitted: "Nothing pending.", assessment: "None due.", interview: "None yet.", offer: "None yet." };
  const board = () => { const done = sorted.filter((r) => ["rejected", "closed"].includes(r.code)); return html`<div class="board">${["planned", ...going].map((code) => { const l = sorted.filter((r) => (code === "planned" ? r.o : r.code === code)); return html`<section><h2>${status(code, code === "planned" ? "Not applied" : undefined)}<i>${l.length}</i></h2>${l.length ? some(l, ui, "col_" + code, 12, card) : html`<p class="none">${NONE[code]}</p>`}</section>`; })}</div>
    <section class="panel"><h2>Finished</h2>${done.length ? some(done, ui, "ended", 8, (r) => html`<button class="row" data-open="${r.id}"><span class="grow"><b>${r.firm}</b><small>${[r.name, r.office].filter(Boolean).join(", ")}</small></span><span class="due">${date(r.sent, day)}</span>${status(r.code)}</button>`) : empty("Rejected and closed applications will be listed here.")}</section>`; };
  const table = () => { const now = Object.hasOwn(SHOW, ui.show ?? "") ? ui.show : "all", l = sorted.filter((r) => now === "all" || r.group === now), top = l.slice(0, ui.more ?? 60); return html`${pills("show", now, Object.entries(SHOW).map(([k, w]) => [k, jobs || k !== "plan" ? w : "Signed up or open", k === "all" ? rows.length : n(k)]))}
    ${top.length ? html`<div class="table"><table><thead><tr><th scope="col">Role</th><th scope="col">Status</th><th scope="col">${jobs ? "Submitted" : "Applied"}</th><th scope="col">Latest</th><th scope="col">Next date</th><th scope="col">Warm contacts</th></tr></thead><tbody>${top.map((r) => html`<tr data-open="${r.id}"><td><button data-open="${r.id}"><b>${r.firm}</b><small>${[r.name, r.office].filter(Boolean).join(", ")}</small></button></td><td>${status(r.code, r.a ? undefined : "Not applied")}</td><td data-label="Sent">${date(r.sent, day)}</td><td>${r.now}</td><td>${r.next && html`${r.next.what} ${date(r.next.day, day)}${!r.next.sure && html`<small>Estimate</small>`}`}</td><td>${r.warm ? plural(r.warm, "person", "people") : ""}</td></tr>`)}</tbody></table></div>` : empty("Nothing fits these filters.")}${l.length > top.length && html`<button class="btn" data-set="more" data-value="${(ui.more ?? 60) + 100}">Show more</button>`}`; };
  return html`${title("Application pipeline", jobs ? `${count(n("going"), "application")} in progress${open ? `, ${open} more worth sending` : ""}. Roles you have not applied to are ranked, and the bar shows how high.` : `${plural(rows.length, "program, conference or event", "programs, conferences and events")}, kept apart from internships.`, controls)}
    <div class="tools bar">${narrow("role", ui, "Filter by organization, role, office or group")}${choose("type", "Organization type", type, [["", "All"], ...kinds.map((k) => [k, say(k)])])}</div>${jobs && view === "board" ? board() : table()}`;
}

const LISTS = {
  all: ["Everyone", () => () => true], reply: ["Owed a reply", (p) => { const s = new Set(p.owe.map((x) => x.id)); return (x) => s.has(x.id); }],
  warm: ["Strong and warm", () => (x) => LEVEL[x.strength] >= 2], replied: ["Replied", () => (x) => x.strength === "responded"], waiting: ["No reply yet", () => (x) => x.strength === "contacted" && x.contact === "open"],
  again: ["Time to reconnect", (p, due) => (x) => due.has(x.id)], new: ["Not contacted", () => (x) => x.strength === "prospect"], stop: ["No more email", () => (x) => x.contact === "stop"],
};
const SORT = { recent: ["Last contact", (x, y) => (y.last_day ?? "").localeCompare(x.last_day ?? "")], close: ["Closest first", (x, y) => LEVEL[y.strength] - LEVEL[x.strength]], name: ["Name", () => 0] };
export function people({ b, today: day, ui }) {
  const p = promises(b, day), due = new Set(keeping(b, day).filter((x) => x.state === "due").map((x) => x.id)), fits = Object.fromEntries(Object.entries(LISTS).map(([k, [, make]]) => [k, make(p, due)])), now = Object.hasOwn(LISTS, ui.who ?? "") ? ui.who : "all", sort = SORT[ui.sort] ? ui.sort : "recent", type = ui.type ?? "", place = ui.office ?? "";
  const all = b.all("person"), offices = {};
  for (const x of all) if (x.office) offices[x.office] = (offices[x.office] ?? 0) + 1;
  const near = all.filter((x) => (!type || b.get("firm", x.firm)?.kind === type) && (!place || x.office === place) && (!ui.person || matches(ui.person, x.name, x.title, x.team, x.office, x.connection, b.get("firm", x.firm)?.name, ...b.where("tie", "person", x.id).map((t) => t.name))));
  const list = near.filter(fits[now]).sort((x, y) => SORT[sort][1](x, y) || x.name.localeCompare(y.name)), top = list.slice(0, ui.more ?? 60), kinds = [...new Set(b.all("firm").map((f) => f.kind).filter(Boolean))].sort();
  return html`${title("Contacts", `${plural(all.length, "person", "people")} across ${plural(new Set(all.map((x) => x.firm).filter(Boolean)).size, "organization")}.`)}
    <div class="tools bar">${narrow("person", ui, "Filter by name, organization, group or shared background")}${choose("type", "Organization type", type, [["", "All"], ...kinds.map((k) => [k, say(k)])])}${choose("office", "Office", place, [["", "All"], ...Object.entries(offices).sort((x, y) => y[1] - x[1]).slice(0, 25).map(([k, n]) => [k, `${k} (${n})`])])}${choose("sort", "Sort", sort, Object.entries(SORT).map(([k, [w]]) => [k, w]))}</div>
    ${pills("who", now, Object.entries(LISTS).map(([k, [w]]) => [k, w, near.filter(fits[k]).length]))}
    ${top.length ? html`<div class="table"><table><thead><tr><th scope="col">Name</th><th scope="col">Relationship</th><th scope="col">Group and office</th><th scope="col">Last contact</th><th scope="col">Next step</th></tr></thead><tbody>${top.map((x) => html`<tr data-open="${x.id}"><td><button data-open="${x.id}"><b>${x.name}</b><small>${[x.title, b.get("firm", x.firm)?.name].filter(Boolean).join(", ")}</small></button></td><td>${bond(x)}</td><td>${[x.team, x.office].filter(Boolean).join(", ")}</td><td data-label="Last contact">${date(x.last_day, day)}</td><td>${fits.reply(x) ? html`<b class="flag">Owed a reply</b>` : x.next ?? (x.contact === "stop" ? "No more email" : fits.again(x) ? "Reconnect" : "")}</td></tr>`)}</tbody></table></div>` : empty("Nobody fits these filters.")}
    ${list.length > top.length && html`<button class="btn" data-set="more" data-value="${(ui.more ?? 60) + 100}">Show more</button>`}`;
}
const LEVELS = ["prospect", "contacted", "responded", "warm", "strong"];
export const bond = (x) => html`<span class="bond"><span aria-hidden="true">${LEVELS.slice(1).map((_, i) => html`<i class="${i < LEVELS.indexOf(x.strength) ? "on" : ""}"></i>`)}</span>${say(x.strength)}</span>`;

// "at Firm" is left out when the name he was given already says it.
export const reach = (i) => `Ask ${i.via_name} to introduce you to ${i.to_name}${i.to_name.includes(i.firm_name) ? "" : ` at ${i.firm_name}`}`;
const tag = (sure) => html`<span class="tag ${sure ? "" : "maybe"}">${sure ? "Recorded" : "Possible"}</span>`;
export function network(s) {
  const now = Object.hasOwn(PARTS, s.ui.net ?? "") ? s.ui.net : "intros";
  return html`${title("Network", "Who you know, where the gaps are, and who could open a door. What people told you is kept apart from what is only possible.")}${pills("net", now, Object.entries(PARTS).map(([k, [w]]) => [k, w]))}${PARTS[now][1](s)}`;
}
const PARTS = {
  intros: ["Introductions", ({ b, today: day, ui }) => {
    const cover = new Map(coverage(b, day).map((c) => [c.id, c])), all = introductions(b, day).filter((i) => !ui.intro || matches(ui.intro, i.firm_name, i.via_name, i.to_name)), sure = all.filter((i) => i.sure), maybe = all.filter((i) => !i.sure);
    const why = (i) => { const c = cover.get(i.firm); return [c.active && `${plural(c.active, "application")} in progress`, c.ahead && `${c.ahead.what.toLowerCase()} ${date(c.ahead.day, day)}`, c.close ? `${plural(c.close, "close contact")} there` : "nobody close there"].filter(Boolean).join(", "); };
    const line = (i) => html`<button class="row" data-open="${i.via}"><span class="grow"><b>${reach(i)}</b><small>${i.reason} ${i.firm_name}: ${why(i)}.</small></span>${tag(i.sure)}</button>`;
    return html`<div class="tools bar">${narrow("intro", ui, "Filter by organization or person")}</div>
      <section class="panel"><h2>Already offered or asked for</h2>${sure.length ? sure.map(line) : empty("No offer is waiting to be taken up.")}</section>
      <section class="panel"><h2>Worth asking</h2><p>Ranked by what you have riding on the organization, how few people you know there, and how close you are to the person you would ask. Nobody has offered these. Check before you ask.</p>${maybe.length ? some(maybe, ui, "maybe", 12, line) : empty("Nothing to suggest yet. Suggestions appear once you know someone well.")}</section>`;
  }],
  map: ["Map", ({ b, today: day, ui }) => {
    const by = ui.by2 ?? "firm", level = ui.level ?? "warm", m = relationMap(b, { by, level, focus: ui.focus || null, find: ui.map ?? "", possible: ui.possible === "yes", wide: innerWidth > 760, today: day }), [x, y, r, d] = m.box, zoom = Math.min(4, Math.max(1, ui.zoom ?? 1)), names = m.names || zoom > 3;
    const bend = (l) => { const mx = (l.a.x + l.z.x) / 2 + (l.z.y - l.a.y) * 0.12, my = (l.a.y + l.z.y) / 2 - (l.z.x - l.a.x) * 0.12; return `M${l.a.x.toFixed(1)} ${l.a.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${l.z.x.toFixed(1)} ${l.z.y.toFixed(1)}`; };
    return html`<div class="tools bar">${narrow("map", ui, "Find a person, firm, group or office")}${choose("by2", "Group by", by, [["firm", "Organization"], ["shared", "Shared background"], ["office", "Office"]])}${choose("level", "Show", level, [["strong", "Strong"], ["warm", "Strong and warm"], ["responded", "Everyone who replied"], ["contacted", "Everyone contacted"], ["prospect", "Everyone"]])}${choose("possible", "Possible links", ui.possible ?? "no", [["no", "Hide"], ["yes", "Show"]])}${ui.focus && html`<button class="btn" data-set="focus" data-value="">Leave ${ui.focus}</button>`}</div>
      ${m.nodes.length ? html`<div class="map z${zoom}"><svg viewBox="${[x, y, r - x, d - y].map(Math.round).join(" ")}" role="group" aria-label="Relationship map">
        ${m.groups.map((g) => html`<rect class="ring" x="${Math.round(g.x - g.w)}" y="${Math.round(g.y - g.h)}" width="${Math.round(2 * g.w)}" height="${Math.round(2 * g.h)}" rx="${Math.round(g.r || 14)}"/>`)}${m.links.map((l) => html`<path class="${l.state}" d="${bend(l)}"><title>${`${l.a.name} ${l.state === "made" ? "introduced you to" : l.state === "named" ? "gave you the name of" : "may know"} ${l.z.name}`}</title></path>`)}
        ${m.nodes.map((n) => html`<g class="dot ${n.strength}" tabindex="0" role="button" data-open="${n.id}" aria-label="${n.name}, ${say(n.strength).toLowerCase()}, ${n.group}"><title>${n.name}, ${say(n.strength).toLowerCase()}</title><circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r}"/>${names && html`<text x="${n.x.toFixed(1)}" y="${(n.y + n.r + 10).toFixed(1)}">${n.name.length > 19 ? n.name.replace(/ .* /, " ").slice(0, 19) : n.name}</text>`}</g>`)}
        ${m.groups.map((g) => html`<text class="name" tabindex="0" role="button" data-focus="${g.name}" x="${Math.round(g.x)}" y="${Math.round(g.y - g.h - 6)}">${g.name.length > 30 ? g.name.slice(0, 29) + "…" : g.name}</text>`)}</svg></div>
      <div class="legend"><span>${["strong", "warm", "responded", "contacted", "prospect"].filter((k) => m.nodes.some((n) => n.strength === k)).map((k) => html`<i class="dot ${k}"><svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6"/></svg>${say(k)}</i>`)}</span><span><i>Solid line: introduced you</i><i>Thin line: gave you the name</i>${ui.possible === "yes" && html`<i>Dashed line: might know each other</i>`}</span><span class="tools"><button class="btn" data-set="zoom" data-value="${zoom - 1}" ${zoom < 2 && html`disabled`} aria-label="Zoom out">Smaller</button><button class="btn" data-set="zoom" data-value="${zoom + 1}" ${zoom > 3 && html`disabled`} aria-label="Zoom in">Larger</button></span></div>
      <p class="hint">${plural(m.nodes.length, "person", "people")} in ${plural(m.groups.length, "group")}, ${plural(m.links.filter((l) => l.sure).length, "recorded link")}. Choose a person to open them, or a group's name to see only that group.</p>` : empty("Nobody fits these filters.")}`;
  }],
  firms: ["Organizations", ({ b, today: day, ui }) => {
    const all = coverage(b, day).filter((c) => !ui.firm || matches(ui.firm, c.name, c.offices.join(" "), c.teams.join(" "))), sets = { thin: ["Need people", (c) => c.thin], active: ["In progress", (c) => c.active], known: ["You know someone", (c) => c.known], all: ["All", () => true] }, now = Object.hasOwn(sets, ui.cover ?? "") ? ui.cover : "all", list = all.filter(sets[now][1]);
    return html`<div class="tools bar">${narrow("firm", ui, "Filter by organization, office or group")}</div>${pills("cover", now, Object.entries(sets).map(([k, [w, f]]) => [k, w, all.filter(f).length]))}
      ${list.length ? html`<div class="table"><table><thead><tr><th scope="col">Organization</th><th scope="col">Who you know</th><th scope="col">Offices and groups they cover</th><th scope="col">Applications</th><th scope="col">Next date</th></tr></thead><tbody>${list.slice(0, ui.more ?? 60).map((c) => html`<tr data-open="${c.id}"><td><button data-open="${c.id}"><b>${c.name}</b><small>${[say(c.kind), c.tier && `tier ${c.tier}`].filter(Boolean).join(", ")}</small></button></td><td>${c.known ? html`${[c.strong && `${c.strong} strong`, c.warm && `${c.warm} warm`, c.responded && `${c.responded} replied`].filter(Boolean).join(", ")}<small>Closest: ${c.best.name}</small>` : c.contacted ? html`${plural(c.contacted, "person", "people")} emailed<small>No reply yet</small>` : "Nobody yet"}${c.thin && html`<small class="flag">Nobody close yet</small>`}</td><td>${[...c.offices.slice(0, 3), ...c.teams.slice(0, 2)].join(", ")}</td><td>${c.sent ? html`${c.sent} sent<small>${c.active} in progress</small>` : ""}</td><td>${c.ahead && html`${c.ahead.what} ${date(c.ahead.day, day)}${!c.ahead.sure && html`<small>Estimate</small>`}`}</td></tr>`)}</tbody></table></div>${list.length > (ui.more ?? 60) && html`<button class="btn" data-set="more" data-value="${(ui.more ?? 60) + 100}">Show more</button>`}` : empty("No organization fits these filters.")}`;
  }],
  again: ["Reconnect", ({ b, today: day, ui }) => {
    const quiet = keeping(b, day).filter((x) => x.state === "due").map((x) => ({ ...x.p, days: gap(x.last, day), bring: material(b, x.id, day)[0]?.text })), idle = stalled(b), at = (p) => b.get("firm", p.firm)?.name ?? "No organization saved";
    return html`<div class="split"><section class="panel"><h2>Time to reconnect</h2><p>People you have not been in touch with for longer than you planned. Change the pace of anyone on the Relationships page.</p>${quiet.length ? some(quiet, ui, "quiet", 12, (p) => html`<button class="row" data-open="${p.id}"><span class="grow"><b>${p.name}</b><small>${at(p)}, ${p.days} days${p.bring ? `. Bring up: ${p.bring.length > 110 ? p.bring.slice(0, 109) + "…" : p.bring}` : ""}</small></span>${bond(p)}</button>`) : empty("You are up to date with everyone close to you.")}</section>
      <section class="panel"><h2>Close, with nothing in progress</h2><p>You know someone well here and have no application this cycle.</p>${idle.length ? some(idle, ui, "idle", 12, (p) => html`<button class="row" data-open="${p.id}"><span class="grow"><b>${at(p)}</b><small>${p.name}${p.open ? `, ${plural(p.open, "role")} saved there` : ""}</small></span>${bond(p)}</button>`) : empty("Every organization where you are close to someone has an application in progress.")}</section></div>`;
  }],
};

const GROUPS = {
  route: ["Kind of email", (p, a) => (a.loose ? "Not clear which" : say(a.route))],
  seniority: ["Seniority", (p) => say(p?.seniority) || "Unknown"],
  firm: ["Organization type", (p, a, b) => say(b.get("firm", p?.firm)?.kind) || "Unknown"],
  tie: ["Shared background", (p, a, b) => (b.where("tie", "person", p?.id)[0] ? "Shares a school, club or program" : "No shared background saved")],
};
const APPS = { kind: ["Organization type", (r, b) => say(b.get("firm", r.firm)?.kind)], team: ["Group", (r) => r.team ?? r.division], office: ["Office", (r) => r.office], cycle: ["Cycle", (r, b) => b.get("cycle", r.cycle)?.name], firm: ["Organization", (r, b) => b.get("firm", r.firm)?.name] };
const START = { cold: "A cold email", named: "An email that named someone you both know", introduction: "An introduction", event: "An event", existing: "Someone you already knew", unclear: "Not clear" };
const BESIDE = { talked: "You had talked with someone there", replied: "Someone there had written back", none: "You knew nobody there yet", undated: "No submission date saved" };
const RESULT = ["Sent", "Interview", "Offer", "Rejected", "Waiting", "Reached an interview"];
const pct = (x) => Math.round(x * 100);
const rate = (k, n) => { const [lo, hi] = range(k, n); return html`<b>${pct(k / n)}%</b> <small>likely ${pct(lo)} to ${pct(hi)}%</small>`; }, few = html`<small>Too few to compare</small>`;
// Counts, and the people behind them. Keeping in touch is a habit here, not a score.
function relations(b, day, list) {
  const g = standing(b, day), late = g.kept.of.filter((id) => !g.kept.yes.includes(id)), most = Math.max(1, ...g.months.map((m) => m.ids.length)), month = (m) => new Date(m + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const bar = (name, n, of, shown, more) => html`<div><span>${name}</span><progress max="${of || 1}" value="${n}" aria-hidden="true"></progress>${shown}<small>${more}</small></div>`;
  return (g.kept.of.length > 0 || g.intros.of.length > 0 || g.promises.of > 0) && html`<section class="panel"><h2>Relationships</h2><p>Every season together. Opening a number shows who it counts.</p><div class="funnel">
      ${g.kept.of.length > 0 && bar("In touch as planned", g.kept.yes.length, g.kept.of.length, list(g.kept.yes, "In touch as planned"), html`of ${plural(g.kept.of.length, "person", "people")} with a pace.${late.length > 0 && html` Longer ago than planned: ${list(late, "Longer ago than planned")}`}`)}
      ${g.intros.of.length > 0 && bar("Introductions met", g.intros.met.length, g.intros.of.length, list(g.intros.met, "Introductions that became a conversation"), html`of ${plural(g.intros.of.length, "person", "people")} someone pointed you to became a conversation.${g.intros.unheard.length > 0 && html` Have not heard how it went: ${list(g.intros.unheard, "Have not heard how it went")}`}`)}
      ${g.promises.of > 0 && bar("Promises kept", g.promises.kept, g.promises.of, String(g.promises.kept), `of ${g.promises.of} you made${g.promises.open ? `, ${g.promises.open} still open` : ""}`)}</div>
      ${g.months.some((m) => m.ids.length) && html`<h3>People you talked with for the first time</h3><div class="funnel">${g.months.map((m) => bar(month(m.month), m.ids.length, most, list(m.ids, `First conversation in ${month(m.month)}`), ""))}</div>`}</section>`;
}
export function insights({ b, today: day, ui }) {
  const cycle = cycleOf(b, ui), { total, steps, assessments, cases, skipped, undated } = progress(b, cycle), most = total || 1, scope = { cycle: cycle || undefined };
  const by = Object.hasOwn(GROUPS, ui.by ?? "") ? ui.by : "route", mail = outreach(b, { ...scope, group: (p, a) => GROUPS[by][1](p, a, b) }), per = Object.hasOwn(APPS, ui.per ?? "") ? ui.per : "kind";
  const list = (ids, name, n = ids.length) => (n ? html`<button class="count" data-list="${ids.join()}" data-name="${name}">${n}</button>` : "0");
  const line = (r, name) => html`<tr class="${r === mail ? "sum" : ""}"><th scope="row">${name}</th><td>${list(r.people, `${name}: emailed`, r.n)}</td><td>${list(r.who.replied, `${name}: replied`, r.replied)}</td><td>${list(r.who.met, `${name}: met`, r.met)}</td><td>${r.n >= ENOUGH ? rate(r.replied, r.n) : few}</td></tr>`;
  const moved = (s) => (s.code === "offer" ? "" : [s.settled && `${s.next} of ${s.settled} with an answer moved on`, s.waiting && `${s.waiting} still waiting`, s.withdrew && `you withdrew ${s.withdrew}`].filter(Boolean).join(", "));
  const did = (x, one, many) => (x.done || x.due) && `${[x.done && plural(x.done, one, many) + " done", x.due && `${x.due} to do`].filter(Boolean).join(", ")}`, sides = [did(assessments, "assessment"), did(cases, "case study", "case studies")].filter(Boolean);
  const table = (heads, rows, more) => html`<div class="table flat ${more}"><table><thead><tr>${heads.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>${rows}</tbody></table></div>`, tries = followUps(b, scope), starts = warmth(b, scope), beside = sideBySide(b, scope).filter((g) => g.sent.length), apps = compareApps(b, { cycle: per === "cycle" ? undefined : cycle || undefined, by: APPS[per][1] });
  const result = (name, g) => html`<tr><th scope="row">${name}</th>${["sent", "interview", "offer", "rejected", "waiting"].map((k, i) => html`<td data-label="${RESULT[i]}">${list(g[k], `${name}: ${k}`)}</td>`)}<td data-label="${RESULT[5]}">${g.sent.length >= ENOUGH ? rate(g.interview.length, g.sent.length) : few}</td></tr>`;
  return html`${title("Insights", "Every number opens the list behind it. A group of fewer than 20 is shown as a count, never as a rate.", cycles(b, cycle))}
    <section class="panel"><h2>Rounds you completed</h2><p>Internships and jobs only. Nothing is filled in for a round an organization skipped or nobody wrote down.</p>
      <div class="funnel">${steps.map((s) => html`<div><span>${s.name}</span><progress max="${most}" value="${s.count}" aria-hidden="true"></progress>${list(s.ids, `${s.name}: completed`, s.count)}<small>${[s.ahead && `${s.ahead} ahead`, moved(s)].filter(Boolean).join(". ")}</small></div>`)}</div>
      ${sides.length > 0 && html`<p class="hint">${sides.join(". ")}. These are kept apart from interviews.</p>`}
      ${skipped.length > 0 && html`<p class="hint">${plural(skipped.length, "application")} reached a later round with no earlier one recorded. ${list(skipped, "Earlier round not recorded", "See which")}</p>`}
      ${undated.length > 0 && html`<p class="hint">${plural(undated.length, "application")} ${undated.length === 1 ? "has" : "have"} no submission date saved. ${list(undated, "No submission date", "See which")}</p>`}</section>
    <section class="panel"><h2>Furthest point reached</h2><p>Each application is counted once, at the latest point the organization has taken it to, including a round that is still ahead.</p>
      <div class="funnel">${steps.map((s) => html`<div><span>${s.name}</span><progress max="${most}" value="${s.furthest}" aria-hidden="true"></progress>${list(s.furthest_ids, `Furthest: ${s.name.toLowerCase()}`, s.furthest)}<small></small></div>`)}</div>
      ${total < ENOUGH && html`<p class="hint">With ${plural(total, "application")}, these are counts. Rates start to mean something at about ${ENOUGH}.</p>`}</section>
    <section class="panel"><div class="title"><h2>What your emails lead to</h2>${choose("by", "Compare by", by, Object.entries(GROUPS).map(([k, [w]]) => [k, w]))}</div>
      <p>Each person counts once ${cycle ? "in this cycle" : "per cycle"}. A reply or conversation is credited to the email it came from and that email's follow-ups, not to whichever was sent last. Introductions, events, LinkedIn and people you already knew are left out.</p>
      ${table([GROUPS[by][0], "Emailed", "Replied", "Met", "Reply rate"], [...mail.groups.map((g) => line(g, g.name)), line(mail, "Everyone")])}
      ${mail.again.length > 0 && html`<p class="hint">${plural(mail.again.length, "person", "people")} here had already had an email from an earlier season and never answered it. ${list(mail.again, "Emailed again in a new season", "See who")}</p>`}
      ${mail.unclear.length > 0 && html`<p class="hint">${plural(mail.unclear.length, "person", "people")} replied or met you with no clear origin saved, so no email gets the credit. ${list(mail.unclear, "Origin not clear", "See who")}</p>`}
      ${mail.known.length > 0 && html`<p class="hint">${plural(mail.known.length, "person", "people")} got an email marked cold or named after you were already in touch, so those emails are not counted. ${list(mail.known, "Already in touch", "See who")}</p>`}
      ${mail.unfiled > 0 && html`<p class="hint">${plural(mail.unfiled, "email sequence")} with no cycle saved ${mail.unfiled === 1 ? "is" : "are"} not counted here.</p>`}</section>
    ${tries.length > 0 && html`<section class="panel"><h2>Which email got the answer</h2><p>Someone who answered your first email is not counted in the second row. The rest received the next one, or none.</p>${table(["Email", "People who got it", "Answered this one", "Rate"], tries.map((t) => { const name = ["First email", "Second email", "Third email"][t.n - 1] ?? `Email ${t.n}`; return html`<tr><th scope="row">${name}</th><td>${list(t.sent, `${name}: sent`)}</td><td>${list(t.answered, `${name}: answered`)}</td><td>${t.sent.length >= ENOUGH ? rate(t.answered.length, t.sent.length) : few}</td></tr>`; }))}</section>`}
    ${starts.length > 0 && html`<section class="panel"><h2>Cold and warm starts</h2><p>Email only, by how the conversation began. The groups differ in more than that, so read this as what happened, not as proof of what works.</p>${table(["It started with", "People", "Wrote back", "Met", "Rate"], starts.map((r) => html`<tr><th scope="row">${START[r.route]}</th><td>${list(r.people, START[r.route])}</td><td>${list(r.replied, `${START[r.route]}: wrote back`)}</td><td>${list(r.met, `${START[r.route]}: met`)}</td><td>${r.people.length >= ENOUGH ? rate(r.replied.length, r.people.length) : few}</td></tr>`))}</section>`}
    ${beside.length > 0 && html`<section class="panel"><h2>Relationships and results</h2><p>Who you knew at the organization on the day you applied, next to what happened. It shows two things side by side. It does not show that one caused the other.</p>${table(["On the day you applied", ...RESULT], beside.map((g) => result(BESIDE[g.code], g)), "wide")}</section>`}
    ${relations(b, day, list)}
    ${apps.length > 0 && html`<section class="panel"><div class="title"><h2>Compare applications</h2>${choose("per", "By", per, Object.entries(APPS).map(([k, [w]]) => [k, w]))}</div>${table([APPS[per][0], ...RESULT], (ui.apps ? apps : apps.slice(0, 12)).map((g) => result(g.name, g)), "wide")}${apps.length > 12 && html`<button class="quiet" data-flip="apps">${ui.apps ? "Show fewer" : `Show all ${apps.length}`}</button>`}</section>`}`;
}

// The same question looks the same here, on Today and, in words, to an assistant.
export const askRow = (q, day) => html`<div class="row loose asks"><span class="grow"><b>${q.ask}</b>${q.known && html`<small class="known">${q.known}</small>`}${q.by && html`<small class="flag">Answer by ${date(q.by, day)}</small>`}${q.open && html`<button class="quiet" data-open="${q.open}">Open the record</button>`}</span><span class="tools">${q.choices.map((c, i) => c !== "None of these" && html`<button class="btn ${q.kind === "offer" && i === 0 ? "main" : ""}" data-do="answer" data-id="${q.id}" data-choice="${i}">${c}</button>`)}${q.kind !== "offer" && html`<button class="btn plain" data-do="later" data-id="${q.id}">Ask me later</button><button class="btn plain" data-do="words" data-id="${q.id}">Something else</button>`}</span></div>`;
export function questions({ b, today: day, ui }) {
  // Emails that the rules could not read are a reading job, not a decision, so they stand apart.
  const all = pending(b, day), mail = all.filter((q) => q.kind === "unread"), asks = all.filter((q) => q.kind !== "unread"), now = asks.filter((q) => q.level === "high"), rest = asks.filter((q) => q.level !== "high"), later = pending(b, day, { later: true });
  return html`${title("Questions", all.length ? "Things only you can settle. Your assistants ask the same ones, so you can answer in either place. Every answer can be undone." : "Nothing is waiting for an answer.")}
    ${now.length > 0 && html`<section class="panel"><h2>Needs an answer soon</h2>${now.map((q) => askRow(q, day))}</section>`}
    ${mail.length > 0 && html`<section class="panel"><h2>Emails to read</h2><p>The CRM could not tell what these say, so nothing was guessed. Read each one and choose, or ask ChatGPT or Claude to read them and log what they say. If the text of an email arrives later, its question closes by itself.</p>${some(mail, ui, "mails", 6, (q) => askRow(q, day))}</section>`}
    ${rest.length > 0 && html`<section class="panel"><h2>When you have a minute</h2>${some(rest, ui, "asks", 12, (q) => askRow(q, day))}</section>`}
    ${later.length > 0 && html`<section class="panel"><h2>Later</h2>${later.map((q) => html`<div class="row"><span class="grow"><b>${q.ask}</b><small>Asked again ${when(q.until, day)}</small></span><button class="quiet" data-do="now" data-id="${q.id}">Ask me now</button></div>`)}</section>`}
    ${!all.length && !later.length && html`<section class="panel">${empty("When an email or a note could mean more than one role or person, it waits here instead of being guessed.")}</section>`}`;
}

export function history({ changes }) {
  const days = {};
  for (const c of changes ?? []) (days[new Date(c.at).toLocaleDateString("en-CA")] ??= []).push(c);
  return html`${title("History", "Everything that was saved, by you, an assistant or the Sheet. Undo puts the old version back.")}
    ${!changes ? empty("Loading") : Object.entries(days).map(([d, list]) => html`<section class="panel"><h2>${longDate(d)}</h2>${list.map((c) => html`<div class="row"><span class="grow"><b class="${c.undone ? "gone" : ""}">${c.summary}</b><small>${who(c.who)}, ${new Date(c.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}${c.reason ? `. ${c.reason}` : ""}</small></span>${c.undone ? html`<small>Undone</small>` : c.who !== "setup" && html`<button class="quiet" data-do="undo" data-seq="${c.seq}">Undo</button>`}</div>`)}</section>`)}
    ${changes?.length >= 60 && html`<button class="btn" data-do="older">Show older</button>`}`;
}
