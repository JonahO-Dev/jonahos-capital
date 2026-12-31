// What slides out when a record is opened.
import { STAGES, TYPES, say } from "../shared/model.js";
import { WEIGHTS, applicationFor, brief, findPeople, limitLine, mainCycle, nextMessage, opportunities, peopleAt, roleName, slots, stagesOf, when } from "../shared/views.js";
import { doors, LEVEL } from "../shared/network.js";
import { notesOf, prepare } from "../shared/people.js";
import { PREPARE, QUICK, editable, nameOf } from "./forms.js";
import { bond, reach } from "./pages.js";
import { rhythmPart } from "./keeping.js";
import { ago, date, dayBlock, empty, html, icon, plural, status, time, who } from "./ui.js";

const head = (name, sub, chips) => html`<header><div><h2 tabindex="-1">${name}</h2>${sub && html`<p>${sub}</p>`}${chips && html`<div class="chips">${chips}</div>`}</div><button class="x" data-do="close" aria-label="Close">${icon("close")}</button></header>`;
const part = (name, body, tool) => html`<section><div class="title"><h3>${name}</h3>${tool && html`<div class="tools">${tool}</div>`}</div>${body}</section>`;
const quick = (name, words, given = {}, main) => html`<button class="btn ${main && "main"}" data-quick="${name}" data-given="${JSON.stringify(given)}">${words}</button>`;
const more = (name, words, given) => html`<button class="quiet" data-quick="${name}" data-given="${JSON.stringify(given)}">${words}</button>`;
const edit = (type, r) => html`<button class="quiet" data-edit="${type}" data-id="${r.id}">Edit</button>`;
const foot = (type, r, last) => html`<footer><small>${r.id}, version ${r.version}. Changed ${date(new Date(r.updated_at).toLocaleDateString("en-CA"))}${last ? ` by ${last}` : ""}.</small><button class="quiet" data-past="${type}" data-id="${r.id}">See history</button><button class="quiet" data-do="archive" data-type="${type}" data-id="${r.id}">Archive</button></footer>`;
const personRow = (p, sub = p.title) => html`<button class="row" data-open="${p.id}"><span class="grow"><b>${p.name}</b><small>${sub}${p.contact === "stop" && html`<b class="flag">No more email</b>`}</small></span>${bond(p)}</button>`;
const noteRow = (b, n, by) => html`<div class="note"><small>${[by && b.get("person", n.person)?.name, say(n.kind), n.day && date(n.day)].filter(Boolean).join(", ")}</small><p>${n.body}</p>${edit("note", n)}</div>`;
const LINK = { email: (v) => "mailto:" + v, linkedin: (v) => (/^https:\/\//.test(v) ? v : "https://" + v), phone: (v) => "tel:" + v };

// Everything worth knowing before a call, first. The full record follows.
const lines = (list) => html`<ul>${list.map((x) => html`<li>${x}</li>`)}</ul>`;
const INTRO = { asked: "You asked for this", offered: "Offered", named: "Gave you the name", made: "Introduced you", declined: "Declined" };
export function person({ b, today }, p) {
  const x = brief(b, p.id, today), r = prepare(b, p.id, today), notes = b.where("note", "person", p.id).sort((m, n) => (n.day ?? "").localeCompare(m.day ?? "")), next = nextMessage(b, p.id, today), given = { person: p.id }, ties = b.where("tie", "person", p.id), jobs = b.where("job", "person", p.id);
  const said = [p.origin_note, p.origin_sure && !["confirmed"].includes(p.origin_sure) && `${say(p.origin_sure)}, not confirmed`].filter(Boolean).join(". "), intros = [...b.where("intro", "giver", p.id).map((i) => [i, INTRO[i.state], b.get("person", i.other), i.other_name]), ...b.where("intro", "other", p.id).map((i) => [i, i.state === "made" ? "Introduced by" : i.state === "named" ? "Name came from" : `${INTRO[i.state]}, through`, b.get("person", i.giver)])];
  const gist = r.last_note?.body, ask = r.asked;
  return html`${head(p.name, [p.title, p.team && p.title?.includes(p.team) ? null : p.team, x.firm, p.office].filter(Boolean).join(", "), html`${bond(p)}${x.outreach !== "Open" && html`<b class="flag">${x.outreach}</b>`}${p.priority === "high" && html`<b>High priority</b>`}`)}
    <div class="tools">${quick("chat", "Log a conversation", given)}${quick("sent", "Log a message", { ...given, step: next.step })}${quick("reply", "Log a reply", given)}${quick("note", "Add a note", { ...given, kind: "general" })}</div>
    ${part("Before you talk", html`${r.ahead && html`<p class="flag">You are due to talk ${when(b.day(r.ahead), today)}${r.ahead.at && `, ${time(r.ahead.at)}`}.</p>`}
      <dl>${r.last && html`<dt>Last time</dt><dd>${r.last.dated === "by" ? "Before " : ""}${date(r.last.day, today)}${gist ? `. ${gist.length > 420 ? gist.slice(0, 419) + "…" : gist}` : ". Nothing was written down about it."}</dd>`}
      ${r.bring.length > 0 && html`<dt>Bring up</dt><dd>${lines(r.bring.map((n) => n.text))}</dd>`}
      ${r.news.length > 0 && html`<dt>Your news since</dt><dd>${lines(r.news.map((n) => `${n.what}, ${date(n.day, today)}`))}</dd>`}
      ${(x.remember || r.personal.length > 0) && html`<dt>Worth remembering</dt><dd>${x.remember}${r.personal.length > 0 && lines(r.personal.map((n) => n.body))}</dd>`}
      ${r.advice.length > 0 && html`<dt>Advice they gave</dt><dd>${lines(r.advice.map((n) => n.body))}</dd>`}
      ${ask.length > 0 && html`<dt>Already asked${ask.some((q) => q.who) ? " here" : ""}</dt><dd>${lines(ask.map((q) => `${q.text}${q.who ? ` (${q.who})` : ""}`))}</dd>`}
      ${p.next && html`<dt>Next step</dt><dd>${p.next}${p.next_day && `, by ${date(p.next_day, today)}`}</dd>`}</dl>
      ${!r.last && !r.bring.length && !x.remember && !r.news.length && !p.next && html`<p>Nothing saved yet to build on. After you talk, log the chat and what you would raise next time.</p>`}`, more("note", "Add something to bring up", { ...given, kind: "next" }))}
    ${part("Your relationship", html`${lines(r.why)}<dl><dt>How you met</dt><dd>${x.met_through}${said && `. ${said}`}</dd>${(x.shared || ties.length > 0) && html`<dt>What you share</dt><dd>${[x.shared, ties.length > 0 && ties.map((t) => t.name).join(", ")].filter(Boolean).join(". ")}</dd>`}${jobs.length > 0 && html`<dt>Before this</dt><dd>${jobs.map((j) => [j.title, b.get("firm", j.firm)?.name ?? j.firm_name].filter(Boolean).join(", ")).join(". ")}</dd>`}${p.verify && html`<dt>Still to verify</dt><dd class="flag">${p.verify}</dd>`}</dl>
      ${intros.map(([i, how, to, name]) => html`<div class="row"><span class="grow"><small>${how}, ${date(i.made_day ?? i.day, today)}</small>${to ? html`<button data-open="${to.id}"><b>${to.name}</b></button>` : html`<b>${name}</b>`}${i.note && html`<small>${i.note}</small>`}</span>${edit("intro", i)}</div>`)}
      ${b.where("support", "person", p.id).map((h) => html`<div class="row"><span class="grow"><b>${say(h.kind, "support")}</b><small>${[h.day ? date(h.day, today) : "No date saved", h.note].filter(Boolean).join(". ")}</small></span>${edit("support", h)}</div>`)}`, html`${edit("person", p)}<button class="quiet" data-new="intro" data-given="${JSON.stringify({ giver: p.id, state: "offered", day: today })}">Add an introduction</button><button class="quiet" data-new="support" data-given="${JSON.stringify({ ...given, day: today })}">Add support</button>`)}
    ${rhythmPart({ b, today }, p)}
    ${part("Contact details", b.where("contact", "person", p.id).length ? html`${b.where("contact", "person", p.id).map((c) => html`<div class="row">${icon(c.kind === "email" ? "mail" : c.kind === "phone" ? "phone" : "link")}<span class="grow">${LINK[c.kind] ? html`<a href="${LINK[c.kind](c.value)}" target="_blank" rel="noopener noreferrer">${c.value}</a>` : c.value}<small>${say(c.status)}</small></span>${edit("contact", c)}</div>`)}` : empty("No email or profile saved."), html`<button class="quiet" data-new="contact" data-given="${JSON.stringify({ ...given, status: "unverified" })}">Add</button>`)}
    ${part("Promises", r.promises.length ? r.promises.map((m) => html`<div class="row"><button class="tick" data-do="finish" data-id="${m.id}" aria-label="Mark kept: ${m.what}">${icon("offer")}</button><span class="grow"><b>${m.what}</b><small>${m.who === "me" ? "You promised" : "They promised"} on ${date(m.day, today)}${m.follow_day ? `. Follow up ${when(m.follow_day, today)}` : ""}</small></span>${edit("promise", m)}</div>`) : empty("No open promises."), more("promise", "Add", given))}
    ${part("Notes", notes.length ? notes.map((n) => noteRow(b, n)) : empty("Nothing written down yet."), more("note", "Add", given))}
    ${part("Contact so far", x.history.length ? html`<ol class="steps">${x.history.map((h) => html`<li><small>${date(h.day, today)}</small>${h.what}</li>`)}</ol>` : empty("No contact yet."))}
    ${(x.colleagues.length > 0 || r.roles.length > 0) && part(`Also at ${x.firm}`, html`${r.roles.map(({ r: role, a }) => html`<button class="row" data-open="${role.id}"><span class="grow"><b>${role.name}</b><small>${[role.office, b.get("cycle", role.cycle)?.name].filter(Boolean).join(", ")}</small></span>${status(a.status)}</button>`)}${b.where("person", "firm", p.firm).filter((c) => c.id !== p.id && LEVEL[c.strength] >= 1).sort((m, n) => LEVEL[n.strength] - LEVEL[m.strength]).slice(0, 12).map((c) => personRow(c))}`)}
    ${proofs("person", p.id)}`;
}
// The original wording stays on the server until he asks for it.
const proofs = (by, id) => html`<section><button class="quiet" data-proof="${by}" data-id="${id}">See the original records</button></section>`;
const HOST = (u) => { try { return new URL(u).hostname.replace("www.", ""); } catch { return u; } };
export const showProofs = (s, name, list) => html`${head("Original records", name)}<section><p>The wording these records were built from, exactly as it was saved. Old notes can contradict each other. The record shows what was settled.</p>${list.length ? list.map((x) => html`<div class="note"><small>${[x.day && date(x.day, "2000-01-01"), x.ref].filter(Boolean).join(", ")}</small><p><b>${x.label}</b></p>${x.body && html`<p>${x.body}</p>`}${x.url && html`<a href="${x.url}" target="_blank" rel="noopener noreferrer">Open on ${HOST(x.url)}</a>`}</div>`) : empty("Nothing was brought over for this one.")}</section>`;

// Support counts toward an application only if it came before it was sent.
const support = (b, app) => b.where("support", "application", app.id).map((x) => `${b.get("person", x.person)?.name ?? "Someone"}, ${say(x.kind).toLowerCase()}${x.day ? ` ${date(x.day)}${app.sent_day ? (x.day <= app.sent_day ? ", before you applied" : ", after you applied") : ""}` : ", no date saved"}`).join(". ");
const FACTORS = { urgency: "Time pressure", fit: "Fit with credit and banking", people: "People you know there", value: "Strategic value", prep: "Little preparation needed" };
export function role({ b, today }, r) {
  const app = applicationFor(b, r.id), steps = app ? stagesOf(b, app.id) : [], dates = [...b.where("role_date", "role", r.id)].sort((x, y) => x.day.localeCompare(y.day)), firm = b.get("firm", r.firm);
  const score = opportunities(b, today).find((o) => o.id === r.id), team = peopleAt(b, r.firm), s = slots(b, r.firm, r.cycle), tests = app ? b.where("assessment_use", "application", app.id).map((u) => b.get("assessment", u.assessment)).filter(Boolean) : [];
  const notes = app ? b.where("note", "application", app.id) : [], given = { role: r.id }, state = app?.status ?? "planned";
  const gate = { yes: "Eligible", no: "Not eligible", unclear: "Eligibility unclear" }[r.eligible];
  return html`${head(firm?.name, [r.name, r.office].filter(Boolean).join(", "), html`${status(state)}${r.eligible !== "yes" && html`<b class="flag">${gate}</b>`}`)}
    <div class="tools">${state === "planned" ? quick("step", "Mark as submitted", { ...given, stage: "submitted" }, true) : quick("step", "Log a step", { ...given, stage: "" })}${state === "offer" && html`<button class="btn main" data-go="questions">Decide on the offer</button>`}${state === "interview" && html`<button class="btn main" data-set="brief" data-value="${app.id}" data-to="next">Prepare</button>`}${app && quick("note", "Add a note", { application: app.id, firm: r.firm, kind: "general" })}</div>
    ${score && part("Why it ranks here", html`<p>Priority ${score.score} of 100. ${score.reasons.join(". ")}.</p><details><summary>How this is scored</summary><table><tbody>${Object.entries(FACTORS).map(([k, w]) => html`<tr><th scope="row">${w}</th><td>${score.parts[k]} of 3, counted ${WEIGHTS[k] === 1 ? "once" : `${WEIGHTS[k]} times`}</td></tr>`)}</tbody></table><small>Eligibility comes first. A role you cannot apply to is never ranked.</small></details>`)}
    ${part("Dates", dates.length ? dates.map((d) => html`<div class="row">${dayBlock(d.day)}<span class="grow"><b>${say(d.kind, "role_date")}</b><small>${[d.kind !== "target" && say(d.certainty), d.at && time(d.at, d.zone), d.note].filter(Boolean).join(". ")}</small></span>${edit("role_date", d)}</div>`) : empty("No dates saved."), html`<button class="quiet" data-new="role_date" data-given="${JSON.stringify({ role: r.id })}">Add</button>`)}
    ${app && part("Steps", html`<ol class="steps">${steps.map((x) => html`<li><small>${date(x.day, today)}${x.at && `, ${time(x.at)}`}</small><b>${x.stage === "interview" && x.round ? say(x.round) : STAGES[x.stage].say}</b>${x.state !== "done" && html` <i>${x.state === "canceled" ? "canceled" : x.state === "invited" ? "invited, no date yet" : x.stage === "interview" ? "scheduled" : "to do"}</i>`}${x.note && html`<br>${x.note}`}${x.certainty !== "confirmed" && html`<br><small>${say(x.certainty)}, not confirmed</small>`} ${edit("stage", x)}</li>`)}</ol>`)}
    ${tests.length > 0 && part("Assessments", tests.map((t) => html`<button class="row" data-open="${t.id}"><span class="grow"><b>${t.name}</b><small>${t.state === "open" ? (t.due_day ? `Due ${date(b.day(t, "due_day", "due_at"), today)}${t.due_at ? `, ${time(t.due_at)}` : ""}` : "No deadline saved") : say(t.state)}</small></span>${status(t.state === "open" ? "assessment" : "closed", say(t.state))}</button>`))}
    ${part(`People at ${firm?.name}`, team.length ? team.map((p) => personRow(p)) : empty("You do not know anyone here yet."))}
    ${(notes.length > 0 || r.notes) && part("Notes", html`${r.notes && html`<p>${r.notes}</p>`}${notes.map((n) => noteRow(b, n))}`)}
    ${(r.plan || app?.next) && part("Preparation", html`<dl>${app?.next && html`<dt>Next step</dt><dd>${app.next}${app.next_day && `, by ${date(app.next_day, today)}`}</dd>`}${r.plan && html`<dt>Plan</dt><dd>${r.plan}</dd>`}</dl>`)}
    ${part("Details", html`<dl>${[["Group", r.team], ["Division", r.division], ["Requisition", r.requisition], ["Cycle", b.get("cycle", r.cycle)?.name], ["Eligibility", [gate, r.why].filter(Boolean).join(". ")], ["Route", app && say(app.route)], ["Support", app && support(b, app)], ["Limit", limitLine(s)], ["Rolling review", r.rolling && r.rolling !== "unclear" && say(r.rolling)], ["Last checked", r.seen_day && date(r.seen_day, today)], ["Source", r.source]].filter(([, v]) => v).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}${r.url && html`<dt>Posting</dt><dd><a href="${r.url}" target="_blank" rel="noopener noreferrer">Open the posting</a></dd>`}</dl>`, html`${edit("role", r)}${app && html`<button class="quiet" data-edit="application" data-id="${app.id}">Edit application</button>`}`)}
    ${proofs("role", r.id)}`;
}

export function firm({ b, today }, f) {
  const roles = b.where("role", "firm", f.id), fresh = b.where("moment", "firm", f.id).sort((x, y) => y.day.localeCompare(x.day)), team = peopleAt(b, f.id), rest = b.where("person", "firm", f.id).filter((p) => p.strength === "prospect"), notes = b.where("note", "firm", f.id), s = slots(b, f.id, mainCycle(b)?.id), ways = doors(b, f.id, today), newest = [...roles].sort((x, y) => (applicationFor(b, y.id)?.sent_day ?? "").localeCompare(applicationFor(b, x.id)?.sent_day ?? ""));
  return html`${head(f.name, [say(f.kind), f.tier && `tier ${f.tier}`, f.parent && `part of ${b.get("firm", f.parent)?.name}`].filter(Boolean).join(", "), s.cap && html`<span>${s.unnamed ? `${s.used} sent this cycle, ${s.unnamed} with no role named. The limit is ${s.cap}` : `${s.used} of ${s.cap} applications used this cycle`}${s.shared && ` across ${s.name} organizations`}</span>`)}
    <div class="tools">${quick("role", "Add a role", { firm: f.id })}${quick("person", "Add a contact", { firm: f.id })}${quick("note", "Add a note", { firm: f.id, kind: "general" })}</div>
    ${(f.why || f.offices || f.groups || f.target) && part("Why this organization", html`${f.why && html`<p>${f.why}</p>`}<dl>${[["Offices", f.offices], ["Groups", f.groups], ["People to know", f.target && `${team.filter((p) => LEVEL[p.strength] >= 1).length} of ${f.target} before it opens`]].filter(([, v]) => v).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`)}
    ${ways.length > 0 && part("Ways in", ways.map((i) => html`<button class="row" data-open="${i.via}"><span class="grow"><b>${reach(i)}</b><small>${i.reason}</small></span><span class="tag ${i.sure ? "" : "maybe"}">${i.sure ? "Recorded" : "Possible"}</span></button>`))}
    ${part("Roles", roles.length ? newest.map((r) => { const a = applicationFor(b, r.id); return html`<button class="row" data-open="${r.id}"><span class="grow"><b>${r.name}</b><small>${[r.office, b.get("cycle", r.cycle)?.name, a?.sent_day && `submitted ${date(a.sent_day, today)}`].filter(Boolean).join(", ")}</small></span>${status(a?.status ?? "planned", a ? undefined : "Not applied")}</button>`; }) : empty("No roles saved."))}
    ${part("News", fresh.length ? fresh.map((m) => html`<button class="row" data-open="${m.id}"><span class="grow"><b>${m.what}</b><small>${[say(m.kind, "moment"), date(m.day, today), m.spent && "Mentioned"].filter(Boolean).join(". ")}</small></span></button>`) : empty("Nothing saved. News here is a reason to write to the people you know at the organization."), more("moment", "Add", { firm: f.id, kind: "firm" }))}
    ${part("People", team.length || rest.length ? [...team, ...rest].map((p) => personRow(p)) : empty("Nobody yet."))}
    ${part("Notes", html`${f.notes && html`<p>${f.notes}</p>`}${notes.map((n) => noteRow(b, n, true))}${!f.notes && !notes.length && empty("Nothing written down yet.")}`, edit("firm", f))}
    ${proofs("firm", f.id)}`;
}

// Everything else shows its fields, what it links to, and the action that finishes it.
const DONE = { task: "Mark done", promise: "Mark kept", assessment: "Mark completed", meeting: "Mark as done", moment: "Mark as mentioned", milestone: "Everyone knows" };
export function other({ b, today }, type, r) {
  // Something still ahead cannot be marked as done.
  const ahead = type === "meeting" && b.day(r) > today;
  const linked = Object.entries(TYPES[type].fields).filter(([k, f]) => f.as === "link" && r[k]);
  const extra = type === "assessment" ? b.where("assessment_use", "assessment", r.id).map((u) => ["application", u.application]) : type === "meeting" ? b.where("meeting_person", "meeting", r.id).map((u) => ["person", u.person]) : [];
  const go = ([t, id]) => { const row = b.get(t, id); return row && html`<button class="row" data-open="${t === "application" ? row.role : id}"><span class="grow"><b>${t === "application" ? roleName(b, b.get("role", row.role)) : nameOf(b, t, row)}</b><small>${TYPES[t].name}</small></span></button>`; };
  const notes = type === "meeting" ? notesOf(b, r) : [];
  const show = Object.entries(TYPES[type].fields).filter(([k, f]) => f.as !== "link" && r[k] !== null && !["name", "what", "choices"].includes(k)).map(([k, f]) => [f.label, f.as === "date" ? `${date(r[k], today)}, ${when(r[k], today)}` : f.as === "time" ? time(r[k]) : f.as === "yes" ? (r[k] ? "Yes" : "No") : f.as === "pick" ? say(r[k], type) : r[k]]);
  const open = ["open", "scheduled"].includes(r.state) || (type === "moment" && !r.spent);
  return html`${head(r.name ?? r.what ?? TYPES[type].name, TYPES[type].name)}
    <div class="tools">${open && !ahead && DONE[type] && html`<button class="btn main" data-do="finish" data-id="${r.id}">${DONE[type]}</button>`}<button class="btn" data-edit="${type}" data-id="${r.id}">Edit</button></div>
    ${part("Details", html`<dl>${show.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`)}
    ${(linked.length > 0 || extra.length > 0) && part("Linked to", [...linked.map(([k, f]) => [f.to, r[k]]), ...extra].map(go))}
    ${notes.length > 0 && part("Notes", notes.map((n) => noteRow(b, n)))}`;
}

export const showRecord = (s, type, r) => html`${{ person, role, firm }[type]?.(s, r) ?? other(s, type, r)}${foot(type, r)}`;
export const showFoot = (type, r) => foot(type, r);
export const showForm = (name, body, sub) => html`${head(name, sub)}${body}`;
export const showList = (s, name, ids) => html`${head(name, plural(ids.length, "record"))}<section>${ids.map((id) => { const p = s.b.get("person", id), a = !p && s.b.get("application", id), r = a && s.b.get("role", a.role); return p ? personRow(p, [p.title, s.b.get("firm", p.firm)?.name].filter(Boolean).join(", ")) : r && html`<button class="row" data-open="${r.id}"><span class="grow"><b>${s.b.get("firm", r.firm)?.name}</b><small>${r.name}</small></span>${status(a.status)}</button>`; })}</section>`;
export const showAdd = () => html`${head("Add a record", "Choose what happened or what is new.")}<section>${Object.entries({ ...QUICK, debrief: PREPARE.debrief }).filter(([, q]) => !q.aside).map(([k, q]) => html`<button class="row" data-quick="${k}"><span class="grow"><b>${q.say}</b><small>${q.about}</small></span>${icon("next")}</button>`)}</section>`;

// Earlier versions, each with what changed.
export function showPast(s, type, r, list) {
  const field = (k) => TYPES[type].fields[k]?.label ?? (k === "archived" ? "Archived" : null), read = (k, v) => (v === null || v === undefined ? "empty" : k === "archived" ? (v ? "yes" : "no") : TYPES[type].fields[k].as === "link" ? nameOf(s.b, TYPES[type].fields[k].to, s.b.get(TYPES[type].fields[k].to, v) ?? { id: v }) : TYPES[type].fields[k].as === "pick" ? say(v, type) : v);
  return html`${head("History", r.name ?? TYPES[type].name)}<section>${list.map((x, i) => { const was = list[i + 1]?.body, diff = was ? Object.keys(x.body).filter((k) => field(k) && (x.body[k] ?? null) !== (was[k] ?? null)) : []; return html`<div class="note"><small>Version ${x.version}, ${new Date(x.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}, ${who(x.who)}</small><p><b>${x.summary}</b></p>${diff.map((k) => html`<p>${field(k)}: <s>${read(k, was[k])}</s> to ${read(k, x.body[k])}</p>`)}${i > 0 && html`<button class="quiet" data-do="bring" data-type="${type}" data-id="${r.id}" data-version="${x.version}">Bring this version back</button>`}</div>`; })}</section>`;
}

const THEMES = { navy: "Navy", burgundy: "Burgundy", indigo: "Indigo", copper: "Copper", graphite: "Graphite" };
export const themes = (now) => html`<div class="themes" role="group" aria-label="Color theme">${Object.entries(THEMES).map(([k, w]) => html`<button data-theme-pick="${k}" aria-pressed="${String(k === now)}"><span data-color="${k}"><i></i><i></i><i></i></span>${w}</button>`)}</div>`;
export const looks = (now) => html`<div class="toggle" role="group" aria-label="Light or dark">${[["auto", "Match my device"], ["light", "Light"], ["dark", "Dark"]].map(([k, w]) => html`<button data-look-pick="${k}" aria-pressed="${String(k === now)}">${w}</button>`)}</div>`;
// How long ago the Sheet and the email script last checked in. Two hours of silence means that a
// timer has stopped.
const lately = (s, name) => { const at = s.settings[name] && JSON.parse(s.settings[name]); return at && { ...at, late: Date.now() - Date.parse(at.at) > 72e5 }; };
export const sheetState = (s) => { const on = lately(s, "sheet"); return on && { ...on, words: `Sheet synced ${ago(on.at)}` }; };
// Emails can keep arriving while their text does not. Half a day apart means that part has stopped.
export const mailState = (s) => { const on = lately(s, "mail"); return on && { ...on, missing: !!on.newest && (!on.text || Date.parse(on.newest) - Date.parse(on.text) > 432e5), words: `Email read ${ago(on.at)}` }; };
const sheetPart = (s) => { const on = sheetState(s); return html`<p>${on ? html`<b class="${on.late || on.problems ? "flag" : ""}">${on.words}${on.problems ? `, with ${plural(on.problems, "row")} that ${on.problems === 1 ? "needs" : "need"} a look` : ""}.</b> ${on.late ? "It normally checks every 15 minutes. Open the Sheet and choose CRM, then Sync now." : "It checks every 15 minutes. Edits on either side reach the other."}` : "Connect your Google Sheet to edit records there as well. Changes on either side reach the other within about 15 minutes."}</p><div class="tools"><button class="btn" data-do="sheet">${on ? "Make a new Sheet key" : "Connect the Sheet"}</button>${on && html`<button class="btn" data-do="unsheet">Disconnect</button>`}</div>`; };
const mailPart = (s) => { const on = mailState(s); return html`<p>${on ? html`<b class="${on.late || on.problems ? "flag" : ""}">${on.words}.</b> ${on.late ? "It normally checks every half hour. Open the email script in Google and run checkNow to see why it stopped." : "It checks every half hour."}${on.waiting > 0 && ` ${plural(on.waiting, "newer email")} ${on.waiting === 1 ? "is" : "are"} still waiting for the text to arrive.`}${on.problems > 0 && ` ${plural(on.problems, "email")} could not be sent. The next check tries again.`}` : "Connect your email so that applications, interviews, tests, rejections and replies save themselves. A small script in your own Google account reads the emails already saved in your Drive, and sends only the few lines that matter."}</p>
  ${on?.missing && html`<p class="flag">The text of your emails stopped arriving${on.text && ` on ${date(on.text.slice(0, 10))}`}. Until it is back, the CRM goes by the subject alone and asks you about the rest.</p>`}
  <div class="tools"><button class="btn" data-do="mail">${on ? "Make a new email key" : "Connect email"}</button>${on && html`<button class="btn" data-do="mailLog">See what it did</button><button class="btn" data-do="unmail">Disconnect</button>`}</div>`; };
// What each kind of outcome means, for the list of emails it looked at.
const DID = { saved: "Saved", already: "Already in the CRM", asked: "Waiting for your answer", removed: "You removed this one", refused: "Could not be saved" };
export function showMail(s, list) {
  const did = list.filter((x) => DID[x.did]), rest = list.filter((x) => !DID[x.did]), row = (x) => html`<div class="note"><small>${[x.at && time(x.at).replace(/^/, date(x.at.slice(0, 10)) + ", "), DID[x.did] ?? "No news in it"].filter(Boolean).join(". ")}</small><p><b>${x.subject}</b></p>${x.what && html`<p>${x.what}</p>`}</div>`;
  return html`${head("What it did with your email", `The last ${plural(list.length, "email")} about recruiting, newest first.`)}<section>${did.length ? did.map(row) : empty("Nothing yet.")}${rest.length > 0 && html`<details><summary>${plural(rest.length, "email")} with no news in ${rest.length === 1 ? "it" : "them"}</summary>${rest.map(row)}</details>`}<p class="hint">To take something back, use Undo on the Today page or under History. It is not saved again.</p></section>`;
}
const KEYS = {
  sheet: ["Your Sheet key", "Shown once. It opens only the Sheet sync, never this website.", html`In the Sheet, choose <b>CRM</b>, then <b>Connect</b>, and paste this key there.`],
  mail: ["Your email key", "Shown once. It opens only the email door, never this website.", html`In the email script, open <b>Project Settings</b>, the gear on the left. Under <b>Script Properties</b>, add one called <b>key</b>, paste this as its value, and save. Then run <b>connect</b>.`],
};
export const showKey = (kind, key) => html`${head(KEYS[kind][0], KEYS[kind][1])}<section><p>${KEYS[kind][2]} If you lose it, make a new one here. The old one then stops working.</p><p><input class="key" value="${key}" readonly aria-label="${KEYS[kind][0]}"></p><div class="tools"><button class="btn main" data-do="copy" data-kind="${kind}">Copy the key</button><button class="btn" data-do="close">Done</button></div></section>`;
export const showSettings = (s) => html`${head("Settings")}
  ${part("Theme", html`${themes(s.settings.theme ?? "navy")}<p>Status colors stay the same in every theme, so red always means rejected.</p>`)}
  ${part("Light or dark", looks(s.settings.look ?? "auto"))}
  ${part("Your records", html`<p>${s.settings.records === "made-up" ? "This copy holds made-up records only." : "This copy holds your real records."}</p><div class="tools">${s.preview ? html`<p>Backup and restore work on the private site, not in this preview.</p>` : html`<button class="btn" data-do="backup">Download a backup</button>${s.settings.records === "made-up" && html`<label class="btn">Restore a backup<input type="file" accept=".json,application/json" data-restore hidden></label><button class="btn" data-do="reset">Start over with fresh made-up records</button>`}`}</div><p id="progress" role="status"></p>`)}
  ${!s.preview && part("Email", mailPart(s))}
  ${!s.preview && part("Google Sheet", sheetPart(s))}
  ${!s.preview && html`<section><form method="post" action="/signout"><button class="btn">Sign out on this device</button></form></section>`}`;

export function find(s, ask) {
  const q = ask.toLowerCase().trim(), { b } = s;
  if (q.length < 2) return [];
  const hit = (t) => String(t ?? "").toLowerCase().includes(q);
  return [
    // The people he knows best come first when a name is common.
    ...findPeople(b.all("person"), ask).sort((x, y) => LEVEL[y.strength] - LEVEL[x.strength]).map((p) => [p.id, p.name, [p.title, b.get("firm", p.firm)?.name].filter(Boolean).join(", ")]),
    ...b.all("firm").filter((f) => hit(f.name) || hit(f.aliases)).map((f) => [f.id, f.name, "Organization"]),
    ...b.all("role").filter((r) => hit(r.name) || hit(r.requisition) || hit(b.get("firm", r.firm)?.name)).map((r) => [r.id, roleName(b, r), [r.office, r.requisition].filter(Boolean).join(", ")]),
    ...b.all("person").filter((p) => hit(p.connection) || hit(p.remember) || hit(p.team)).map((p) => [p.id, p.name, p.connection ?? p.team ?? ""]),
    ...b.all("note").filter((n) => hit(n.body) && (n.person || n.firm)).map((n) => [n.person ?? n.firm, n.body.slice(0, 80), `Note on ${b.get("person", n.person)?.name ?? b.get("firm", n.firm)?.name}`]),
    ...b.all("task").filter((t) => hit(t.name)).map((t) => [t.id, t.name, "Task"]),
  ].filter((x, i, all) => all.findIndex((y) => y[0] === x[0]) === i).slice(0, 12);
}
export { editable, QUICK };
