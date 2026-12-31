// The Relationships page: who to write to and why, how often he wants to be in touch, his news,
// theirs, and how he wants his messages written. It only shows and sorts. The reasons are worked out
// in shared/relations.js, so an assistant gives the same answer. Nothing is sent from here.
import { CIRCLES, EVERY, plain, say, sure } from "../shared/model.js";
import { PACE, audience, comingUp, concerns, falls, keeping, newsworthy, pace, paceWords, planFor, rhythm, styles, touch, week } from "../shared/relations.js";
import { nextMessage, shift } from "../shared/views.js";
import { bond, choose, matches, narrow, pills, some, title } from "./pages.js";
import { date, dayBlock, empty, html, icon, plural } from "./ui.js";

const SECTIONS = [["week", "This week"], ["pace", "Keep in touch"], ["mine", "Your news"], ["theirs", "Their news"], ["rules", "Writing rules"]];
const cut = (s, n = 200) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const at = (b, p) => [p.title, b.get("firm", p.firm)?.name].filter(Boolean).join(", ");
const act = (what, words, more = {}, look = "btn") => html`<button class="${look}" data-do="${what}" ${Object.entries(more).map(([k, v]) => v !== undefined && v !== null && html`data-${k}="${v}" `)}>${words}</button>`;
const quick = (name, words, given = {}, look = "btn") => html`<button class="${look}" data-quick="${name}" data-given="${JSON.stringify(given)}">${words}</button>`;
const wrote = (b, id, today, words = "I wrote to them") => quick("sent", words, { person: id, step: nextMessage(b, id, today).step });
const who = (b, p) => html`<button class="name" data-open="${p.id}"><b>${p.name}</b></button><small>${at(b, p)}</small>`;

export function keep(s) {
  const now = SECTIONS.some(([k]) => k === s.ui.keep) ? s.ui.keep : "week";
  return html`<nav class="sub" aria-label="Relationships">${SECTIONS.map(([k, w]) => html`<button data-set="keep" data-value="${k}" ${k === now && html`aria-current="page"`}>${w}</button>`)}</nav>${VIEWS[now](s)}`;
}

const GROUPS = {
  owed: ["You owe them", "An answer, a thank-you, or something you said you would do."],
  loop: ["Tell them how it went", "They helped you, or they work where you just applied. Nothing says they have heard."],
  moment: ["A good moment to write", "Something is new with them, or a day you set has come."],
  due: ["It has been a while", "Longer than you planned, and you have something to say."],
};
// What settles each kind of reason without a message.
const SETTLE = { reply: "No answer needed", thanks: "I thanked them", promise: "I did it", check: "They did it" };
// What is about this one person comes first. News that is the same for everyone is one short line.
const lines = (x) => { const own = x.say.filter((t) => !t.mine).slice(0, 2), all = x.say.filter((t) => t.mine); return [...own.map((t) => [t.from, cut(t.text)]), ...(all.length ? [["You could share", cut(all.map((t) => t.short).join(". "), 160)]] : [])]; };
const entry = (b, x, today) => html`<article class="one"><div>${who(b, x.p)}${bond(x.p)}</div>
  <div>${x.why.slice(0, 3).map((w) => html`<p class="why">${w.say}</p>`)}${lines(x).map(([from, text]) => html`<p class="say"><b>${from}:</b> ${text}</p>`)}${!x.pace.ok && html`<p class="say">${x.pace.say}</p>`}</div>
  <div class="tools">${wrote(b, x.id, today, x.kind === "reply" ? "I answered" : undefined)}${SETTLE[x.kind] && act("finish", SETTLE[x.kind], { id: x.why[0].id })}${act("draft", "Get a draft", { id: x.id }, "quiet")}${!["reply", "thanks", "promise"].includes(x.kind) && act("wait", "Not now", { id: x.id }, "quiet")}</div></article>`;

const STATES = { all: ["Everyone", () => true], due: ["Due", (x) => x.state === "due"], soon: ["Next three weeks", (x) => x.state === "soon"], later: ["Later", (x) => x.state === "later"], news: ["Only with news", (x) => x.state === "news"], rest: ["On hold", (x) => ["wait", "paused", "alone"].includes(x.state)] };
const next = (x, today) => ({ due: html`<b class="flag">Due since ${date(x.next, today)}</b>`, wait: `Not before ${date(x.next, today)}`, news: "When there is news", alone: "Left alone", paused: "Outreach is paused", open: "No date yet" })[x.state] ?? date(x.next, today);
// Both choices are his. An empty one means the usual pace for how close they are.
const usual = (p) => (PACE[p.strength] ? `Usual: ${PACE[p.strength]} weeks` : "No pace set");
const set = (name, words, id, now, list) => html`<select data-keep="${name}" data-id="${id}" aria-label="${words}">${list.map(([v, w]) => html`<option value="${v}" ${v === (now ?? "") && html`selected`}>${w}</option>`)}</select>`;
const circle = (p, plan) => set("circle", `What ${p.name} is to you`, p.id, plan?.circle, [["", "Not said"], ...CIRCLES.map((c) => [c, say(c, "keep")])]);
const every = (p, plan) => set("every", `How often to be in touch with ${p.name}`, p.id, plan?.every, [["", usual(p)], ...Object.keys(EVERY).map((c) => [c, say(c, "keep")])]);

const SHARE = { helped: "They had a hand in it", hand: "They helped you in the past year", close: "People you are close to", other: "Added by you" };
const KIND = { moved: "New job", promoted: "Promotion", firm: "Firm news", deal: "Deal", personal: "Personal", date: "Day to remember", wait: "Write again" };

const VIEWS = {
  week({ b, today: day, ui }) {
    const w = week(b, day), quietly = w.bare.length + w.held.length > 0;
    return html`${title("Relationships", w.count ? `${plural(w.count, "person has", "people have")} a reason to hear from you. ${w.count > 5 ? "In each group, start at the top." : "Each reason comes from something you saved."}` : "Nobody is waiting to hear from you.", html`${quick("chat", "Log a conversation")}${quick("moment", "Add their news")}`)}
      ${Object.entries(GROUPS).map(([k, [name, words]]) => w[k].length > 0 && html`<section class="panel"><h2>${name}</h2><p>${words}</p>${some(w[k], ui, "w_" + k, k === "owed" ? 8 : 5, (x) => entry(b, x, day))}</section>`)}
      ${!w.count && html`<section class="panel">${empty("When someone writes, helps, changes jobs or has not heard from you in a while, they show up here with the reason.")}</section>`}
      ${quietly && html`<div class="rest ${w.bare.length && w.held.length ? "split" : ""}">${w.bare.length > 0 && html`<section class="panel"><h2>Due, with nothing to say yet</h2><p>A message with no reason rarely gets an answer. Add something to bring up, or wait for news.</p>${some(w.bare, ui, "w_bare", 6, (x) => html`<div class="row loose"><span class="grow">${who(b, x.p)}<small>Last in touch ${date(x.last, day)}</small></span><span class="tools">${quick("note", "Add something", { person: x.id, kind: "next" }, "quiet")}${act("wait", "Not now", { id: x.id }, "quiet")}</span></div>`)}</section>`}
        ${w.held.length > 0 && html`<section class="panel"><h2>Hold off for now</h2><p>There is a reason to write, and a better reason to wait.</p>${some(w.held, ui, "w_held", 6, (x) => html`<button class="row" data-open="${x.id}"><span class="grow"><b>${x.p.name}</b><small>${x.pace.say}</small></span>${x.pace.from && html`<span class="due">${date(x.pace.from, day)}</span>`}</button>`)}</section>`}</div>`}`;
  },
  pace({ b, today: day, ui }) {
    const all = keeping(b, day).filter((x) => !ui.close || matches(ui.close, x.p.name, at(b, x.p), x.p.team, say(x.plan?.circle, "keep"))), kind = ui.circle ?? "", near = all.filter((x) => !kind || (kind === "?" ? !x.plan?.circle : x.plan?.circle === kind)), now = Object.hasOwn(STATES, ui.when ?? "") ? ui.when : "all", list = near.filter(STATES[now][1]), top = list.slice(0, ui.more ?? 60);
    const used = CIRCLES.filter((c) => b.all("keep").some((k) => k.circle === c));
    return html`${title("Keep in touch", `Your own rule is every ${PACE.strong} to ${PACE.warm} weeks, or when there is real news. Change it for anyone.`)}
      <div class="tools bar">${narrow("close", ui, "Filter by name, organization or group")}${used.length > 0 && choose("circle", "Show", kind, [["", "Everyone"], ...used.map((c) => [c, say(c, "keep")]), ["?", "Not said yet"]])}</div>
      ${pills("when", now, Object.entries(STATES).map(([k, [words, fits]]) => [k, words, near.filter(fits).length]))}
      ${top.length ? html`<div class="table paces"><table><thead><tr><th scope="col">Name</th><th scope="col">Relationship</th><th scope="col">What they are to you</th><th scope="col">How often</th><th scope="col">Last in touch</th><th scope="col">Next</th></tr></thead><tbody>${top.map((x) => html`<tr><td><button data-open="${x.id}"><b>${x.p.name}</b><small>${at(b, x.p)}</small></button></td><td>${bond(x.p)}</td><td>${circle(x.p, x.plan)}</td><td>${every(x.p, x.plan)}</td><td data-label="Last in touch">${date(x.last, day)}</td><td ${["soon", "later"].includes(x.state) && html`data-label="Next"`}>${next(x, day)}</td></tr>`)}</tbody></table></div>` : empty(all.length ? "Nobody fits these filters." : "People show up here once you rate them warm or strong, or set a pace for them on their page.")}
      ${list.length > top.length && html`<button class="btn" data-set="more" data-value="${(ui.more ?? 60) + 100}">Show more</button>`}`;
  },
  mine({ b, today: day, ui }) {
    const all = [...b.all("milestone")].sort((x, y) => y.day.localeCompare(x.day)), open = all.filter((m) => m.state === "open"), past = all.filter((m) => m.state !== "open"), ideas = newsworthy(b, day);
    return html`${title("Your news", "When something good happens, this shows who helped and has not heard. You tell them yourself, then mark it here.", quick("milestone", "Add your news", {}, "btn main"))}
      ${ideas.length > 0 && html`<section class="panel"><h2>Worth telling people?</h2>${ideas.map((x) => html`<div class="row"><span class="grow"><b>${x.name}</b><small>${date(x.day, day)}</small></span>${quick("milestone", "Make it news", { name: cut(x.name, 160), day: x.day, application: x.application })}</div>`)}</section>`}
      ${open.map((m) => { const list = audience(b, m, day), told = list.filter((x) => x.told?.state === "told").length, left = list.filter((x) => !x.told); return html`<section class="panel shared"><div class="title"><h2>${m.name}</h2><div class="tools">${html`<button class="quiet" data-edit="milestone" data-id="${m.id}">Edit</button>`}${quick("tell", "Add someone", { milestone: m.id }, "quiet")}${act("finish", "Everyone knows", { id: m.id })}</div></div>
        <p>${date(m.day, day)}. ${told ? `${plural(told, "person knows", "people know")}, ${left.length} to go.` : `${plural(left.length, "person", "people")} could hear it.`}</p>${m.line ? html`<blockquote>${m.line}</blockquote>` : html`<p class="hint">Add how you would say it, and it goes into every draft.</p>`}
        ${Object.entries(SHARE).map(([g, words]) => { const l = list.filter((x) => x.group === g).sort((x, y) => !!x.told - !!y.told); return l.length > 0 && html`<h3>${words}</h3>${some(l, ui, `m_${m.id}_${g}`, 6, (x) => heard(b, m, x, day))}`; })}
        ${!list.length && empty("Nobody has helped or is close to you yet.")}</section>`; })}
      ${!open.length && html`<section class="panel">${empty("Nothing to share right now. An accepted offer or a program you got into is suggested here by itself.")}</section>`}
      ${past.length > 0 && html`<section class="panel"><h2>Shared before</h2>${some(past, ui, "past", 5, (m) => html`<button class="row" data-open="${m.id}"><span class="grow"><b>${m.name}</b><small>${plural(b.where("told", "milestone", m.id).filter((t) => t.state === "told").length, "person", "people")} heard it from you</small></span><span class="due">${date(m.day, day)}</span></button>`)}</section>`}`;
  },
  theirs({ b, today: day, ui }) {
    const ahead = comingUp(b, day, 120), last = b.all("moment").map((m) => ({ ...m, on: falls(m, day) })).filter((m) => m.on <= day).sort((x, y) => y.on.localeCompare(x.on)), fresh = last.filter((m) => !m.spent), old = last.filter((m) => m.spent);
    const about = (x) => (x.person ? b.get("person", x.person)?.name : b.get("firm", x.firm)?.name), knows = (m) => { const l = m.person ? [] : concerns(b, m).map((id) => b.get("person", id).name); return l.length > 0 && `You know ${l.length > 3 ? `${l.slice(0, 3).join(", ")} and ${l.length - 3} more` : l.join(", ")} there`; };
    const line = (m, on, tools) => html`<div class="row">${dayBlock(on)}<button class="grow" data-open="${m.id}"><b>${m.what}</b><small>${[about(m), knows(m), m.kind !== "wait" && !sure(m) && "Not confirmed"].filter(Boolean).join(". ")}</small></button>${m.url && html`<a class="quiet" href="${m.url}" target="_blank" rel="noopener noreferrer">Read it</a>`}<span class="tag">${KIND[m.kind]}</span>${tools}</div>`;
    return html`${title("Their news", "New jobs, deals and days worth remembering. A real reason to write beats checking in.", html`${quick("moved", "Someone changed jobs")}${quick("moment", "Add their news", {}, "btn main")}`)}
      <section class="panel"><h2>Coming up</h2>${ahead.length ? some(ahead, ui, "ahead", 8, (x) => line(b.get("moment", x.id) ?? { ...x, url: null }, x.day)) : empty("Nothing dated in the next four months.")}</section>
      <section class="panel"><h2>New, and not mentioned yet</h2>${fresh.length ? some(fresh, ui, "fresh2", 8, (m) => line(m, m.on, html`<span class="tools">${m.person && act("draft", "Get a draft", { id: m.person }, "quiet")}${act("finish", "Mentioned", { id: m.id }, "quiet")}</span>`)) : empty("Nothing waiting. Tell ChatGPT or Claude what you hear about someone and it shows up here.")}</section>
      ${old.length > 0 && html`<section class="panel"><h2>Mentioned already</h2>${some(old, ui, "old", 4, (m) => line(m, m.on))}</section>`}`;
  },
  rules({ b }) {
    const list = styles(b), off = b.all("style").filter((r) => r.off);
    return html`${title("Writing rules", "How you want messages written. Your assistants read these before they draft anything for you.", html`${list.length > 0 && act("rules", "Copy all")}<button class="btn main" data-new="style" data-given="${JSON.stringify({ place: Math.min(200, b.all("style").length + 1) })}">Add a rule</button>`)}
      ${list.length ? html`<section class="panel rules">${list.map((r) => html`<div class="rule"><h3>${r.name}</h3><div><p>${r.rule}</p>${r.how && html`<small>${r.how}</small>`}</div><button class="quiet" data-edit="style" data-id="${r.id}" aria-label="Edit: ${r.name}">Edit</button></div>`)}</section>` : html`<section class="panel">${empty("No rules yet. Add the first one, such as how long a cold email may be.")}</section>`}
      ${off.length > 0 && html`<section class="panel"><h2>Not in use</h2>${off.map((r) => html`<button class="row" data-open="${r.id}"><span class="grow"><b>${r.name}</b><small>${cut(r.rule, 120)}</small></span></button>`)}</section>`}`;
  },
};
// One person and one piece of news: told, not needed, or still to tell.
const heard = (b, m, x, day) => html`<div class="row loose"><span class="grow">${who(b, x.p)}<small>${[x.group !== "close" && x.how, !x.told && x.spoke && `You were in touch on ${date(x.spoke, day)}, so they may know`, x.paused && "Outreach is paused"].filter(Boolean).join(". ")}</small></span>${x.told ? html`<span class="tag ${x.told.state === "told" ? "full" : "maybe"}">${say(x.told.state, "told")}${x.told.state === "told" && x.told.day ? ` ${date(x.told.day, day)}` : ""}</span>${act("untell", "Take back", { id: x.told.id }, "quiet")}` : html`<span class="tools">${act("tell", "Told them", { id: x.id, news: m.id, state: "told" })}${act("draft", "Get a draft", { id: x.id }, "quiet")}${act("tell", "Not needed", { id: x.id, news: m.id, state: "skip" }, "quiet")}</span>`}</div>`;

// On a person's own page: the same two choices, when they are next due, and what is new with them.
export function rhythmPart({ b, today }, p) {
  const plan = planFor(b, p.id), r = rhythm(b, p), x = keeping(b, today).find((k) => k.id === p.id), ok = pace(b, p.id, today), news = b.where("moment", "person", p.id).sort((m, n) => n.day.localeCompare(m.day)), last = touch(b, p.id).last;
  return html`<section><div class="title"><h3>Keeping in touch</h3><div class="tools">${act("draft", "Get a draft", { id: p.id }, "quiet")}${act("wait", "Not now", { id: p.id }, "quiet")}</div></div>
    <p class="${ok.ok ? "" : "flag"}">${ok.say}${x?.next && ok.ok ? ` ${x.state === "due" ? "Your pace says it is time" : `Next: ${date(x.next, today)}`}.` : ""}</p>
    <div class="fields two"><label>What they are to you${circle(p, plan)}</label><label>How often${every(p, plan)}</label></div>
    ${plan?.why && html`<p>${plan.why}</p>`}
    ${news.map((m) => html`<div class="row"><button class="grow" data-open="${m.id}"><b>${m.what}</b><small>${[say(m.kind, "moment"), date(falls(m, today), today), m.spent && "Mentioned"].filter(Boolean).join(". ")}</small></button>${!m.spent && act("finish", "Mentioned", { id: m.id }, "quiet")}</div>`)}
    <div class="tools">${quick("moment", "Add their news", { person: p.id }, "quiet")}${quick("moved", "They changed jobs", { person: p.id }, "quiet")}<button class="quiet" ${plan ? html`data-edit="keep" data-id="${plan.id}"` : html`data-new="keep" data-given="${JSON.stringify({ person: p.id })}"`}>${plan ? "Edit the plan" : "Say why they matter"}</button></div></section>`;
}

const HOLD = [["2 weeks", { days: 14 }], ["1 month", { days: 30 }], ["3 months", { days: 91 }], ["Only with real news", { every: "news" }], ["Leave them alone", { every: "never" }]];
export function showWait({ b, today }, id) {
  const p = b.get("person", id), plan = planFor(b, id);
  return html`<header><div><h2 tabindex="-1">Not now</h2><p>${p.name}, ${at(b, p)}</p></div><button class="x" data-do="close" aria-label="Close">${icon("close")}</button></header>
    <section><p>Choose when to suggest them again. Your relationship and history stay as they are.</p>
      <label class="wide">Why wait <i>optional</i><input id="why" maxlength="200" autocomplete="off" placeholder="Such as: on leave until March"></label>
      <div class="tools holds">${HOLD.map(([words, how]) => act("hold", words, { id, ...how }))}</div>
      ${plan && (plan.not_before > today || ["news", "never"].includes(plan.every)) && html`<p class="hint">Now: ${plan.not_before > today ? `not before ${date(plan.not_before, today)}` : say(plan.every, "keep").toLowerCase()}. ${act("hold", "Suggest them again as usual", { id }, "quiet")}</p>`}</section>`;
}
export const laterDay = (today, days) => (days ? shift(today, +days) : null);
export const ruleText = (b) => ["These are my writing rules for messages. Follow every one of them.", "", ...styles(b).map((r, i) => `${i + 1}. ${r.name}: ${r.rule}${r.how ? ` ${r.how}` : ""}`)].join("\n");
