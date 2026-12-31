// Holds the records in memory, listens for clicks, and saves. The adapter is either
// the live site (live.js) or the preview (preview.js).
import { PREP, SEEN, TYPES, columns, listed, typeOf } from "../shared/model.js";
import { settling } from "../shared/prep.js";
import { book, finish, localDay, shift } from "../shared/views.js";
import { pending as asked, settle as answerFor } from "../shared/pending.js";
import * as pages from "./pages.js";
import { keep, laterDay, ruleText, showWait } from "./keeping.js";
import { letter, planned, tell } from "../shared/relations.js";
import { buildSet, chatText, pickSet, prep, runChanges, running, showHandoff, showPrep, storyHandoff } from "./coaching.js";
import { PREPARE, QUICK, editable, form, listing, quickStart, tuner, values } from "./forms.js";
import { find, looks, mailState, sheetState, showAdd, showForm, showKey, showList, showMail, showPast, showProofs, showFoot, showRecord, showSettings, themes } from "./panels.js";
import { draw, html, icon } from "./ui.js";

const NAV = [["today", "Today"], ["pipeline", "Pipeline"], ["people", "Contacts"], ["keep", "Relationships"], ["network", "Network"], ["prep", "Prep"], ["insights", "Insights"], ["questions", "Questions"], ["history", "History"]];
// Everything the site can show, and the five pages a phone has room for beside More.
const VIEW = { ...pages, prep, keep }, PHONE = ["today", "pipeline", "people", "keep", "prep"].map((k) => (k === "keep" ? [k, "Relations"] : NAV.find(([x]) => x === k))), REST = NAV.filter(([k]) => !PHONE.some(([x]) => x === k));
const $ = (q, el = document) => el.querySelector(q);

export async function run(api, root, preview) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const s = { preview, rows: {}, b: null, rev: 0, settings: {}, today: localDay(new Date(), zone), ui: {}, page: "today", changes: null, news: [], prep: "no", run: null };
  let panel = null, pending = null, back = [];

  // Records ------------------------------------------------------------------
  const settle = () => {
    s.today = localDay(new Date(), zone);
    s.b = book(Object.fromEntries([...SEEN, ...(s.prep === "yes" ? PREP : [])].map((t) => [t, [...s.rows[t].values()].filter((r) => !r.archived)])), zone);
  };
  const filled = (t, list, cols) => new Map((list ?? []).map((x) => { const r = Array.isArray(x) ? Object.fromEntries(cols.map((c, i) => [c, x[i]])) : x; return [r.id, r]; }));
  // Preparation is fetched the first time that page is opened. After that it stays in step.
  const loadPrep = async () => {
    const got = await api.prep();
    for (const t of PREP) s.rows[t] = filled(t, got.tables[t], listed(t));
    s.prep = "yes";
    settle();
  };
  const ready = async () => { if (s.prep !== "yes") { try { await loadPrep(); } catch (e) { s.prep = "failed"; throw e; } } };
  // The long wording of one record, which the list leaves out.
  const whole = async (id) => { for (const [t, r] of (await api.details(id)).rows) s.rows[t].set(r.id, r); settle(); };
  const load = async () => {
    const got = await api.load(s.rev, s.prep === "yes");
    if (!got) return false;
    s.rev = got.rev;
    s.settings = got.settings;
    if (got.news) s.news = got.news.map(([seq, at, who, reason, summary, ids]) => ({ seq, at, who, reason, summary, ids }));
    s.news = s.news.filter((n) => n.seq > (+got.settings.seen || 0));
    // A page that was already open is sent only what changed since.
    if (got.rows) for (const [t, r] of got.rows) s.rows[t].set(r.id, r);
    else { for (const t of SEEN) s.rows[t] = filled(t, got.tables[t], columns(t)); for (const t of PREP) s.rows[t] ??= new Map(); if (s.prep === "yes") await loadPrep(); }
    settle();
    return true;
  };
  const lookup = (id) => { const type = typeOf(id); return type && s.rows[type]?.get(id) ? [type, s.rows[type].get(id)] : null; };

  async function commit(ask, words) {
    // The same request number is kept while retrying, so a lost answer never saves twice.
    pending = pending?.for === JSON.stringify(ask) ? pending : { for: JSON.stringify(ask), id: crypto.randomUUID() };
    const got = await api.save({ ...ask, request: pending.id, day: s.today });
    pending = null;
    for (const { type, row } of got.rows) s.rows[type].set(row.id, row);
    // A gap means an assistant or another device saved in between, so fetch everything.
    if (got.seq && !s.preview && !s.settings.loaded && s.settings.records === "made-up") {
      // The first save on an empty installation also changes the reset and backup policy.
      s.rev = 0;
      await load();
    } else if (got.seq === s.rev + 1) s.rev = got.seq;
    else if (got.seq) { s.rev = 0; await load(); }
    s.changes = null;
    settle();
    paint();
    toast(words ?? (got.seq ? `Saved. ${got.summary}` : got.summary), got.seq);
    return got;
  }

  // Drawing ------------------------------------------------------------------
  const dialog = document.createElement("dialog"), sheet = document.createElement("div"), note = document.createElement("div");
  sheet.className = "body";
  dialog.append(sheet);
  note.id = "toast";
  note.setAttribute("role", "status");
  const open = () => asked(s.b, s.today).filter((q) => q.level !== "low").length, sheetLine = () => [mailState(s), sheetState(s)].map((on) => on && html`<p class="${on.late || on.problems || on.missing ? "late" : ""}">${on.words}</p>`);
  const nav = (list) => list.map(([k, w]) => html`<button data-go="${k}" ${s.page === k && html`aria-current="page"`}>${icon(k)}<span>${w}</span>${k === "questions" && open() > 0 && html`<i>${open()}</i>`}</button>`);
  const shell = () => html`<aside><div class="brand"><img class="logo" alt="" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADQAAAA0CAMAAADypuvZAAAA2FBMVEUoASsrCDE1DTMQADEcACaSfH7o2cTYx7eym5ZgJjCiNRHbTQYzBylbPVPk0b6hiopHIzn35cz+9df+8dP87NH++NiOOCP8XAD+YQCOLBKEcoBLKkaXgIOPVk3xTgCZX1H99tl8ZG4YAB42FTVlSFvFsqa6PgiVMRZcGSHGRQrGPwK6qaK8pp6Ub20LADGvRBjSzMGplpVTNU1bQVNCFzG7QQ3QvrCigXvnSQBnHh5qT2JQLUmgSStwIhIBABrqVAJ3V2OEaXSVTTrt6tT//+DZ1sbDr6RhNEA/tT0vAAABgElEQVRIx+3T6VLCMBAA4JSGtnIIuUwRrECLtRS5FA88ELze/43cBIKOZRx+Ok6/mR6Tyaa7mwahXC73T1nWPrMKlr19t5GF8bcFMpNx0XGB4x2UykapgqueaxzWMkF1Qhnjwj2SvpT6gnvjWAi2QXnzZ+q4RR1CCD8JfOkDHRactmGIrLFON5NfPYw4ob0zmByfK4n0+ykltGaFSiHc1YHugJL2RSD92EZQ/jD25WjMCXcHSjqZ7mgtvqSEjUeQ1JUeqJSlnLkU0qOayJQE30HXjLRvbqU/QxUIse+grGROhBAQALFEdLCpCaPmvRL1KOHOg+rYENu2jRIIenwKq8q0A92gcxOEI5dwhcJiYtKHNixiJYHw8nOruNQ8qM0xncBVxohBnfpC745uufSD1YugQoMVX4vb7FzB6IZwpjgxWwSPYPX2tbFCeNvym713w1vC5ytxsjFrfEx6g3SQprrjkyjbcKzoX9T8n9jejK51MdrllzNgKfuckFwu90d9Akd2L2JV1zFjAAAAAElFTkSuQmCC"><span>JonahOS<small>Capital</small></span></div><nav aria-label="Pages">${nav(NAV)}</nav><footer>${s.settings.records === "made-up" && html`<p>Made-up records</p>`}<div id="sheet"></div><button data-do="settings">${icon("settings")}<span>Theme and settings</span></button></footer></aside>
    <main><div class="top"><div class="search" role="search">${icon("search")}<input id="find" type="search" placeholder="Search contacts, organizations, roles and notes" aria-label="Search" autocomplete="off"><kbd>Ctrl K</kbd><div id="found"></div></div>${preview && html`<div class="pick">${themes(s.settings.theme)}${looks(s.settings.look)}</div>`}<button class="btn main" data-do="add">${icon("plus")}<span>Add record</span></button></div><div class="page" id="page"></div></main>
    <nav class="tabs" aria-label="Pages">${nav(PHONE)}<button data-do="more">${icon("settings")}<span>More</span>${open() > 0 && html`<i>${open()}</i>`}</button></nav>`;
  function paint() {
    if (!$("#page", root)) draw(root, shell());
    for (const el of root.querySelectorAll("aside nav, .tabs")) draw(el, el.className === "tabs" ? html`${nav(PHONE)}<button data-do="more">${icon("settings")}<span>More</span>${open() > 0 && html`<i>${open()}</i>`}</button>` : nav(NAV));
    draw($("#sheet", root), sheetLine());
    // A filter he is typing in keeps its place while the page redraws around it.
    const box = document.activeElement?.dataset?.find, at = box && document.activeElement.selectionStart;
    const slid = $(".sub", root)?.scrollLeft;
    draw($("#page", root), VIEW[s.page](s));
    // On a phone the row of Prep pages scrolls sideways. The open one stays in sight.
    const sub = $(".sub", root), here = sub && $("[aria-current]", sub);
    if (here) { sub.scrollLeft = slid ?? 0; if (here.offsetLeft < sub.scrollLeft || here.offsetLeft + here.offsetWidth > sub.scrollLeft + sub.clientWidth) sub.scrollLeft = here.offsetLeft - 24; }
    if (s.page === "prep" && s.prep === "no") { s.prep = "loading"; loadPrep().catch((e) => { s.prep = "failed"; fail(e); }).finally(() => s.page === "prep" && paint()); }
    if (box) { const el = $(`[data-find="${box}"]`, root); el?.focus(); el?.setSelectionRange(at, at); }
    if (s.page === "history" && !s.changes) api.changes().then((list) => { s.changes = list; if (s.page === "history") draw($("#page", root), pages.history(s)); }, fail);
    if (panel && !panel.form) show(panel, true);
  }
  function dress(theme, look) {
    document.documentElement.dataset.color = theme;
    document.documentElement.dataset.look = look;
    for (const b of document.querySelectorAll("[data-theme-pick]")) b.setAttribute("aria-pressed", String(b.dataset.themePick === theme));
    for (const b of document.querySelectorAll("[data-look-pick]")) b.setAttribute("aria-pressed", String(b.dataset.lookPick === look));
    try { localStorage.setItem("look", JSON.stringify([theme, look])); } catch {}
  }
  let fade;
  function toast(words, seq) {
    draw(note, html`<span>${words}</span>${seq && html`<button data-do="undo" data-seq="${seq}">Undo</button>`}`);
    (dialog.open ? dialog : document.body).append(note);
    clearTimeout(fade);
    fade = setTimeout(() => draw(note, ""), seq ? 9000 : 5000);
  }
  const fail = (e) => toast(e.message);
  // Firms used to be a page of its own. Old links still reach it.
  const at = (page) => { if (page === "firms") s.ui.net = page; return page === "firms" ? "network" : NAV.some(([k]) => k === page) ? page : "today"; };
  const go = (page, id) => {
    s.page = at(page);
    try { history.pushState(null, "", `#${s.page}${id ? "/" + id : ""}`); } catch {}
    if (dialog.open) close();
    paint();
    scrollTo(0, 0);
  };

  // The panel ----------------------------------------------------------------
  function show(next, still) {
    if (!still && panel && next !== panel && !next.back) back.push(panel);
    panel = next;
    const body = next.view();
    if (!body) return close();
    const at = still ? sheet.scrollTop : 0;
    draw(sheet, body);
    sheet.scrollTop = at;
    if (!dialog.open) dialog.showModal();
    if (next.tune) tuner($("form", sheet), next.tune, s, next.start);
    if (!still) (next.form ? $("input,select,textarea", dialog) : $("h2", dialog))?.focus();
  }
  function close() {
    panel = null;
    back = [];
    if (dialog.open) dialog.close();
    document.body.append(note);
    draw(sheet, "");
  }
  const goBack = () => { const last = back.pop(); last ? show({ ...last, back: true }) : close(); };
  const record = (id) => {
    let hit = lookup(id);
    if (hit?.[0] === "application") hit = lookup(hit[1].role);
    if (!hit) return toast("That record is not here anymore.");
    if (hit[0] === "question") return go("questions");
    const [type, { id: key }] = hit, slide = () => show({ view: () => { const r = s.rows[type].get(key); return r && !r.archived && (showPrep(s, type, r) ? html`${showPrep(s, type, r)}${showFoot(type, r)}` : showRecord(s, type, r)); } });
    if (TYPES[type].set) return void whole(key).then(slide, fail);
    slide();
  };
  function ask(name, fields, start, make, words, tune) {
    const f = { form: true, fields, start, make, words, tune, note: "" };
    f.view = () => showForm(name, form(f.fields, f.start, s.b), f.note || words);
    show(f);
  }
  const quick = async (name, given = {}) => {
    const q = QUICK[name] ?? PREPARE[name];
    if (PREPARE[name]) await ready();
    ask(q.say, listing(q.fields, s.b, s.today), QUICK[name] ? quickStart(name, s.today, given) : given, (v) => q.make(v, s, given), q.about + ".", q.tune);
    // A mock interview that was just set up opens, so that he can start it.
    if (name === "mock") panel.after = (got) => { back = []; const made = got.rows.find((r) => r.type === "session"); chat({ session: made.row.id }); };
  };
  const chat = ({ session, story, ids, format, minutes, application }) => {
    if (story) return show({ view: () => showHandoff(storyHandoff(s.b, s.rows.story.get(story)), "Your story goes along word for word, with what is not confirmed marked as such. Nothing is sent from here.") });
    const x = session && s.rows.session.get(session), set = pickSet(s.b, s.today, (x ? (x.plan ?? "").split(",").map((i) => i.trim()) : ids.split(","))), text = chatText(s.b, { session, set, format: x?.format ?? (format || "drill"), minutes: x?.minutes ?? +(minutes || set.reduce((n, q) => n + q.minutes, 0)), application: x?.application ?? (application || null) });
    show({ view: () => showHandoff(text) });
  };
  const fresh = (type, given) => ask(`Add ${TYPES[type].name.toLowerCase()}`, editable(type), given, (v) => [{ do: "add", type, set: v }]);
  function edit(type, id) {
    const was = s.rows[type].get(id), all = editable(type);
    const fields = Object.fromEntries(Object.entries(all).filter(([k, f]) => f.as !== "link" || f.to === "firm" || TYPES[type].set || was[k] || ["person", "attempt"].includes(k) || (k === "follows" && was.step === "follow_up")));
    // Only messages to the people on this record can be what led to it.
    const people = type === "meeting" ? s.b.where("meeting_person", "meeting", id).map((w) => w.person) : [was.person], only = people.flatMap((p) => s.b.where("attempt", "person", p)).map((a) => a.id).filter((x) => x !== id);
    for (const k of ["attempt", "follows"]) if (fields[k]) fields[k] = { ...fields[k], only };
    if (type === "stage" && ["accepted", "declined"].includes(was.stage)) delete fields.stage;
    ask(`Edit ${TYPES[type].name.toLowerCase()}`, fields, { ...was }, (v) => {
      const set = Object.fromEntries(Object.entries(v).filter(([k, x]) => (panel.start[k] ?? null) !== x));
      return Object.keys(set).length ? [{ do: "edit", type, id, version: panel.start.version, set }] : [];
    });
  }

  // Someone else changed the record while the form was open: show both, lose nothing.
  function clash(e, v) {
    const f = panel, now = e.more.current;
    s.rows[e.more.type].set(now.id, now);
    settle();
    const label = (k) => f.fields[k]?.label;
    const moved = Object.keys(f.fields).filter((k) => (now[k] ?? null) !== (f.start[k] ?? null));
    const mine = Object.keys(f.fields).filter((k) => (v[k] ?? null) !== (f.start[k] ?? null));
    f.note = `This changed after you opened it${moved.length ? `: ${moved.map(label).join(", ").toLowerCase()}` : ""}. The newest version is below${mine.length ? ", with your edits kept" : ""}. Check it, then save again.`;
    f.start = { ...now };
    draw(sheet, showForm("Check before saving", form(f.fields, { ...now, ...Object.fromEntries(mine.map((k) => [k, v[k]])) }, s.b), f.note));
  }

  const acts = {
    add: () => show({ view: showAdd, menu: true }),
    settings: () => show({ view: () => showSettings(s) }),
    more: () => show({ view: () => html`<header><div><h2 tabindex="-1">More</h2></div><button class="x" data-do="close" aria-label="Close">${icon("close")}</button></header><section>${REST.map(([k, w]) => html`<button class="row" data-go="${k}">${icon(k)}<span class="grow"><b>${w}</b></span>${k === "questions" && open() > 0 && html`<small>${open()} waiting</small>`}</button>`)}<button class="row" data-do="settings">${icon("settings")}<span class="grow"><b>Theme and settings</b></span></button></section>` }),
    close, back: goBack,
    finish: async ({ id }) => {
      const [type, r] = lookup(id), changes = type === "assignment" ? [{ do: "edit", type, id, version: r.version, set: { state: "done" } }] : finish(s.b, type, id, s.today);
      await commit({ changes });
    },
    // Practice on the site, one question at a time. Each answer is saved as soon as he judges it.
    run: ({ ids, format, minutes, application, session }) => { s.run = { ids: ids.split(",").filter(Boolean), at: 0, done: [], began: Date.now(), format, minutes: minutes ? +minutes : null, application, session }; show({ run: true, view: () => running(s) }); },
    hint: () => { s.run.hinted = true; show(panel, true); },
    reveal: ({ help }) => { Object.assign(s.run, { open: true, help, stopped: Date.now() }); show(panel, true); sheet.scrollTop = 0; },
    skip: () => { next(); show(panel, true); },
    rate: async ({ score }) => {
      const run = s.run, got = await commit({ changes: runChanges(s.b, run, +score, s.today) }, "Saved.");
      run.session ??= got.rows.find((r) => r.type === "session")?.row.id;
      run.done.push({ id: run.ids[run.at], score: run.help === "shown" ? Math.min(2, +score) : +score, help: run.help });
      next();
      // Mistakes that two good answers have worked off are closed, so the open list stays short.
      const fixed = settling(s.b, s.today);
      if (fixed.length) await commit({ changes: fixed.slice(0, 50) }, `${fixed.length === 1 ? "One mistake is" : `${fixed.length} mistakes are`} fixed.`);
      if (panel?.run) { show(panel, true); sheet.scrollTop = 0; }
    },
    chat: (d) => chat(d),
    // Keeping in touch. A draft is text to copy into a chat. Nothing here writes to anyone.
    draft: ({ id }) => show({ view: () => showHandoff(letter(s.b, id, s.today), "It asks for a draft and nothing more. Read it, change it and send it yourself. Then log the message here.", "Get a draft") }),
    rules: () => show({ view: () => showHandoff(ruleText(s.b), "Your connected assistants read these by themselves. Copy them only for a chat that is not connected.", "Your writing rules") }),
    wait: ({ id }) => show({ view: () => showWait(s, id) }),
    hold: async ({ id, days, every }) => { const why = $("#why", sheet)?.value.trim(), day = laterDay(s.today, days), was = s.b.where("keep", "person", id)[0]; await commit({ changes: [planned(s.b, id, { not_before: day, wait: day ? why || null : null, ...(every ? { every, ...(why && { why }) } : ["news", "never"].includes(was?.every) && !days && { every: null }) })] }); goBack(); },
    tell: ({ id, news, state }) => commit({ changes: [tell(s.b, news, id, { state, day: s.today })] }),
    untell: ({ id }) => commit({ changes: [{ do: "archive", type: "told", id, version: s.rows.told.get(id).version }] }),
    mock: ({ format, minutes, application }) => quick("mock", { format, minutes: minutes ? +minutes : 30, application }),
    ready: ({ id }) => commit({ changes: [{ do: "edit", type: "story", id, version: s.rows.story.get(id).version, set: { state: "ready" } }] }),
    settle: ({ id }) => commit({ changes: [{ do: "edit", type: "mistake", id, version: s.rows.mistake.get(id).version, set: { state: "settled" } }] }),
    archive: async ({ type, id }) => { await commit({ changes: [{ do: "archive", type, id, version: s.rows[type].get(id).version }] }); goBack(); },
    undo: async ({ seq }) => { await commit({ undo: +seq }, "Undone. The earlier version is back."); s.news = s.news.filter((n) => n.seq !== +seq); paint(); },
    // Everything saved up to now counts as seen, on every device.
    seen: async () => { await api.settings({ seen: s.rev }); s.settings.seen = String(s.rev); s.news = []; paint(); toast("Cleared. History still has all of it."); },
    answer: async ({ id, choice }) => {
      const q = s.rows.question.get(id), words = q && JSON.parse(q.choices)[choice].say;
      if (q?.kind !== "offer") return reply(id, { choice: +choice });
      // The one decision that asks twice.
      show({ view: () => showForm(`${words} this offer?`, html`<section><p>${q.detail}</p><p>This records your decision here. It does not contact the organization.</p><div class="tools"><button class="btn main" data-do="decide" data-id="${id}" data-choice="${choice}">${words} the offer</button><button class="btn" data-do="close">Not yet</button></div></section>`) });
    },
    later: ({ id }) => reply(id, { later: shift(s.today, 7) }, "This comes back in a week, under Questions."),
    now: ({ id }) => commit({ changes: [{ do: "edit", type: "question", id, version: s.rows.question.get(id).version, set: { snooze_day: null } }] }),
    words: ({ id }) => ask("Answer in your own words", { words: { label: "Your answer", as: "long", max: 1000 } }, {}, (v) => answerFor(s.b, s.today, id, v.words ? v : { words: "None of these" }).changes, asked(s.b, s.today).find((q) => q.id === id)?.ask),
    sheet: async () => { const { key } = await api.sheet({}); show({ view: () => showKey("sheet", key) }); },
    mail: async () => { const { key } = await api.mail({}); show({ view: () => showKey("mail", key) }); },
    unmail: async () => { await api.mail({ off: true }); delete s.settings.mail; paint(); toast("Your email is disconnected. Its key no longer works."); },
    mailLog: async () => { const list = await api.mail(); show({ view: () => showMail(s, list) }); },
    unsheet: async () => { await api.sheet({ off: true }); delete s.settings.sheet; paint(); toast("The Sheet is disconnected. Its key no longer works."); },
    copy: async ({ kind }) => { const el = $(".key", sheet); el.select(); await navigator.clipboard.writeText(el.value); toast(kind === "chat" ? "Copied. Paste it into a chat." : kind === "mail" ? "Copied. Paste it in the script's Project Settings, as the property called key." : "Copied. Paste it in the Sheet, under CRM, then Connect."); },
    decide: async ({ id, choice }) => { await commit({ answer: { id, choice: +choice } }); close(); },
    bring: async ({ type, id, version }) => {
      const list = await api.history(type, id), old = list.find((x) => x.version === +version).body, now = s.rows[type].get(id);
      const set = Object.fromEntries(Object.keys(editable(type)).filter((k) => (old[k] ?? null) !== (now[k] ?? null)).map((k) => [k, old[k] ?? null]));
      if (Object.keys(set).length) await commit({ changes: [{ do: "edit", type, id, version: now.version, set }], reason: `Brought back version ${version}` });
      goBack();
    },
    older: async () => { s.changes = [...s.changes, ...(await api.changes(s.changes.at(-1).seq))]; paint(); },
    backup: () => api.backup(progress),
    reset: () => show({ view: () => showForm("Start over?", html`<section><p>This removes everything in this test copy, including what you added, and puts back fresh made-up records. Download a backup first if you want to keep anything.</p><div class="tools"><button class="btn main" data-do="wipe">Start over</button><button class="btn" data-do="back">Keep what is here</button></div><p id="progress" role="status"></p></section>`) }),
    wipe: async () => { await api.reset(s.today, progress); s.rev = 0; await load(); close(); go("today"); toast("Fresh made-up records are in."); },
  };
  const next = () => { const { ids, at, done, format, minutes, application, session } = s.run; Object.assign(s.run, { at: at + 1, open: false, hinted: false, help: null, wrong: "", cause: null, same: false, confidence: "", began: Date.now(), ids, done, format, minutes, application, session }); };
  const reply = (id, how, words) => {
    const got = answerFor(s.b, s.today, id, how);
    return got.changes || got.answer ? commit(got, words) : (paint(), toast("That is already settled."));
  };
  const progress = (words) => { const el = $("#progress"); if (el) el.textContent = words; };

  // Listening ----------------------------------------------------------------
  root.after(dialog, note);
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("button,[data-open],[data-focus]");
    if (e.target === dialog) return close();
    if (!el || el.disabled) return;
    const d = { ...el.dataset };
    try {
      if (d.open) return void ($("#found") && draw($("#found"), ""), record(d.open));
      if (d.go) { if (d.filter) s.ui.who = d.filter; return go(d.go); }
      if (d.quick) return await quick(d.quick, JSON.parse(d.given || "{}"));
      if (d.new) return fresh(d.new, JSON.parse(d.given || "{}"));
      if (d.edit) return edit(d.edit, d.id);
      if (d.list) { const ids = d.list.split(","); return show({ view: () => showList(s, d.name, ids) }); }
      if (d.focus) { s.ui.focus = s.ui.focus === d.focus ? "" : d.focus; return paint(); }
      if (d.set) { if (!["more", "zoom"].includes(d.set)) delete s.ui.more; s.ui[d.set] = ["more", "zoom"].includes(d.set) ? +d.value : d.value; if (d.to) s.ui.prep = d.to; if (["prep", "brief", "keep"].includes(d.set)) { const page = d.set === "keep" ? "keep" : "prep"; if (dialog.open) close(); if (s.page !== page) return go(page); try { history.replaceState(null, "", `#${page}.${s.ui[page] ?? "overview"}`); } catch {} paint(); return d.to || d.set === page ? scrollTo(0, 0) : undefined; } return paint(); }
      if (d.proof) { const list = await api.proofs(d.proof, d.id), name = s.rows[d.proof].get(d.id)?.name; return show({ view: () => showProofs(s, name, list) }); }
      if (d.flip) { s.ui[d.flip] = !s.ui[d.flip]; return paint(); }
      if (d.past) { const list = await api.history(d.past, d.id), r = s.rows[d.past].get(d.id); return show({ view: () => showPast(s, d.past, r, list) }); }
      if (d.themePick || d.lookPick) {
        if (d.themePick) s.settings.theme = d.themePick;
        else s.settings.look = d.lookPick;
        dress(s.settings.theme ?? "navy", s.settings.look ?? "auto");
        return await api.settings(d.themePick ? { theme: d.themePick } : { look: d.lookPick });
      }
      if (d.do) { el.disabled = true; await acts[d.do](d); }
    } catch (err) {
      if (err.code === "conflict") { s.rev = 0; await load().catch(() => {}); paint(); }
      fail(err);
    } finally {
      el.disabled = false;
    }
  });
  document.addEventListener("change", async (e) => {
    const el = e.target;
    // What someone is to him, and how often to be in touch, are saved as soon as he chooses.
    if (el.dataset.keep) { el.disabled = true; try { await commit({ changes: [planned(s.b, el.dataset.id, { [el.dataset.keep]: el.value || null })] }); } catch (err) { fail(err); paint(); } return; }
    if (el.dataset.run) { s.run[el.dataset.run] = el.type === "checkbox" ? el.checked : el.value; return; }
    if (el.dataset.pick) { delete s.ui.more; if (el.dataset.pick === "by2") s.ui.focus = ""; s.ui[el.dataset.pick] = el.value; paint(); }
    if (el.dataset.restore !== undefined && el.files[0]) {
      try { await api.restore(JSON.parse(await el.files[0].text()), progress); s.rev = 0; await load(); close(); go("today"); toast("The backup is restored."); } catch (err) { progress(err.message); }
      el.value = "";
    }
  });
  document.addEventListener("submit", async (e) => {
    if (e.target.dataset.form === undefined) return;
    e.preventDefault();
    const f = panel, bad = $(".bad", e.target), save = $(".main", e.target);
    let v;
    try {
      const got = values(e.target, f.fields, s.b, f.start);
      v = got.out;
      // After a warning about a likely duplicate, saving again means he is sure.
      const changes = [...got.before, ...f.make(v)].map((c) => (e.target.sure ? { ...c, sure: true } : c));
      if (!changes.length) return goBack();
      save.disabled = true;
      bad.textContent = "";
      const saved = await commit({ changes });
      if (f.after) return f.after(saved);
      if (back.at(-1)?.menu) back.pop();
      goBack();
    } catch (err) {
      if (err.code === "conflict" && err.more?.current && f.start.version) return clash(err, v);
      e.target.sure = err.code === "twin";
      bad.textContent = err.message;
      const box = $(`[name="${err.field ?? err.more?.field}"]`, e.target);
      box?.closest("details")?.setAttribute("open", "");
      box?.focus();
    } finally {
      save.disabled = false;
    }
  });
  let hits = [];
  document.addEventListener("input", (e) => {
    if (e.target.dataset.run) { s.run[e.target.dataset.run] = e.target.type === "checkbox" ? e.target.checked : e.target.value; return; }
    if (e.target.dataset.find) { delete s.ui.more; s.ui[e.target.dataset.find] = e.target.value; return paint(); }
    if (e.target.id !== "find") return;
    hits = find(s, e.target.value);
    draw($("#found"), e.target.value.trim().length < 2 ? "" : html`<div class="hits">${hits.length ? hits.map(([id, name, sub]) => html`<button class="row" data-open="${id}"><span class="grow"><b>${name}</b><small>${sub}</small></span></button>`) : html`<p class="empty">Nothing matches.</p>`}</div>`);
  });
  document.addEventListener("keydown", (e) => {
    const el = $("#find");
    // Circles and names on the map work from the keyboard like any button.
    if (["Enter", " "].includes(e.key) && e.target.matches?.("svg [role=button]")) { e.preventDefault(); return void e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (dialog.open) close(); el.focus(); el.select(); }
    if (e.target === el && e.key === "Enter" && hits[0]) { draw($("#found"), ""); record(hits[0][0]); }
    if (e.target === el && e.key === "Escape") { el.value = ""; hits = []; draw($("#found"), ""); }
  });
  document.addEventListener("focusout", () => setTimeout(() => { if (!$(".search")?.contains(document.activeElement)) draw($("#found"), ""); }, 150));
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); panel?.form ? goBack() : close(); });
  const route = () => {
    const [where, id] = location.hash.slice(1).split("/"), [page, part] = where.split(".");
    s.page = at(page);
    if (part && ["prep", "keep"].includes(s.page)) s.ui[s.page] = part;
    if (dialog.open) close();
    paint();
    if (id && TYPES[typeOf(id)]?.set) ready().then(() => { paint(); if (lookup(id)) record(id); }, fail);
    else if (id && lookup(id)) record(id);
  };
  addEventListener("popstate", route);
  // Picks up what the assistants or the other device saved, when he comes back to the tab.
  const check = async () => { if (document.visibilityState !== "visible" || !s.b) return; if (await load().catch(() => false)) { s.changes = null; paint(); } else draw($("#sheet", root), sheetLine()); };
  document.addEventListener("visibilitychange", check);
  setInterval(check, 90000);

  await load();
  dress(s.settings.theme ?? "navy", s.settings.look ?? "auto");
  route();
  if (!preview && s.settings.zone !== zone) api.settings({ zone }).catch(() => {});
  return s;
}
