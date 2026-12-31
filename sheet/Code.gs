/**
 * High Finance CRM: the Google Sheet's side of the sync.
 *
 * Paste this whole file into Extensions, then Apps Script, and save. Then reload the Sheet and
 * choose CRM, then Connect. README.md in this folder has every step.
 *
 * Each row is one record, found again by the ID in column A, so sorting, filtering, inserting rows
 * and adding your own columns are all safe. This file only finds what changed here, sends it, and
 * writes back the answer. The CRM checks every change and decides what happens to it.
 *
 * It can reach this Sheet, the CRM, and the backup files it makes itself. Nothing else.
 */
/** @OnlyCurrentDoc */
const SITE = "https://YOUR-CRM.workers.dev";

const SYNCED = "_synced", LOG = "Sync", ASKS = "Questions", AT_ONCE = 20, MANY_GONE = 10, MANY_EDITS = 60;
const AMBER = "#fde7c4", GREY = "#f1f3f6", HEAD = "#1c2b4a";

function onOpen() {
  SpreadsheetApp.getUi().createMenu("CRM").addItem("Sync now", "syncNow").addItem("Send a large change", "syncAll").addSeparator().addItem("Connect", "connect").addItem("Rebuild every tab", "rebuild").addItem("Stop syncing", "stop").addToUi();
}

// Everyday use --------------------------------------------------------------------
function timed() { run_(false); }
function syncNow() { run_(true); }
function syncAll() { run_(true, true); }

function run_(byHand, large) {
  const lock = LockService.getDocumentLock();
  // One run at a time. The next timer picks up whatever this one leaves.
  if (!lock.tryLock(byHand ? 20000 : 500)) return byHand && tell_("A sync is already running. Try again in a minute.");
  try {
    const done = sync_(large);
    log_(done.words, done.problems, !byHand && done.quiet);
    if (byHand) tell_(done.words + (done.problems.length ? " " + done.problems.length + " to look at, listed on the " + LOG + " tab." : ""));
  } catch (e) {
    // Nothing is marked as synced until it is, so the next run starts from the same place.
    log_("Not synced: " + e.message, null);
    if (byHand) tell_("Not synced. " + e.message);
  } finally {
    lock.releaseLock();
  }
}

function sync_(large) {
  const state = state_(), mirror = mirror_(), before = {}, notes = [], adds = [];
  let edits = [], gone = [];
  if (!state.key) throw new Error("Choose CRM, then Connect, first.");
  state.tabs = mirror["#tabs"];
  if (!state.tabs) throw new Error("Choose CRM, then Rebuild every tab, first.");
  // Rows that were being added when an earlier run was cut off. They are not rows he deleted.
  const unsure = mirror["#adding"] || [];
  state.tabs.forEach(function (tab) {
    const now = (before[tab.name] = read_(tab)), found = {};
    // Two rows with one ID means a row was copied. The one that still matches is the original.
    now.rows.forEach(function (row) { if (row.id) (found[row.id] = found[row.id] || []).push(row); });
    now.rows.forEach(function (row) {
      if (!row.id || /^new-/.test(row.id)) { if (row.id || filled_(tab, row)) adds.push({ tab: tab, row: row }); return; }
      const was = mirror[tab.name + "|" + row.id], same = found[row.id];
      if (!was) return void notes.push({ tab: tab.name, id: row.id, r: row.r, strange: true, say: "This ID did not come from the CRM. Clear it to add the row as new, or delete the row." });
      const first = same.filter(function (x) { return !Object.keys(differs_(tab, was, x.cells)).length; })[0] || same[0];
      if (row !== first) return void notes.push({ tab: tab.name, id: row.id, r: row.r, say: "This row is a copy of " + row.id + ". Clear the ID to add it as a new record, or delete it." });
      const set = differs_(tab, was, row.cells);
      if (Object.keys(set).length) edits.push({ tab: tab.name, id: row.id, set: set });
    });
    Object.keys(mirror).forEach(function (k) { const at = k.indexOf("|"), id = k.slice(at + 1); if (k.slice(0, at) === tab.name && !found[id] && unsure.indexOf(k) < 0) gone.push({ tab: tab.name, id: id }); });
  });
  // A few changed or deleted rows are a decision. Many at once is usually a slip, such as sorting
  // one column without the others.
  const undo = " Use Edit, then Undo, if that was a slip. If you meant it, choose CRM, then Send a large change.";
  if (gone.length > MANY_GONE && !large) { notes.push({ tab: LOG, id: "", say: gone.length + " rows are missing, so none were removed from the CRM." + undo }); gone = []; }
  if (edits.length > MANY_EDITS && !large) { notes.push({ tab: LOG, id: "", say: edits.length + " rows changed at once, so none of those changes were sent." + undo }); edits = []; }
  const held = notes.some(function (n) { return n.tab === LOG; });
  // A new row gets its own key before it is sent, so a lost answer never adds it twice.
  adds.forEach(function (a) { if (!a.row.id) { a.row.id = "new-" + Utilities.getUuid().replace(/-/g, "").slice(0, 20); before[a.tab.name].sheet.getRange(a.row.r, before[a.tab.name].idAt).setValue(a.row.id); } });
  if (adds.length) SpreadsheetApp.flush();

  const jobs = edits.map(function (x) { return ["edits", x]; }).concat(adds.map(function (a) { return ["adds", { tab: a.tab.name, key: a.row.id, row: a.row.cells }]; }), gone.map(function (x) { return ["gone", x]; }));
  let got, problems = notes, changed = 0, i = 0;
  // While a large change waits for him, nothing is written over it either.
  if (held) return { words: "Paused. " + notes.filter(function (n) { return n.tab === LOG; })[0].say, problems: problems };
  do {
    const part = jobs.slice(i, (i += AT_ONCE)), ask = { step: "sync", rev: state.rev, loaded: state.loaded, today: state.today, edits: [], adds: [], gone: [], last: i >= jobs.length, problems: problems.length };
    part.forEach(function (j) { ask[j[0]].push(j[1]); });
    got = ask_(ask);
    if (got.refill) {
      if (got.loaded !== state.loaded) throw new Error("The CRM was restored or replaced. Choose CRM, then Rebuild every tab. Your current tabs are kept as copies.");
      problems = problems.concat(got.problems || []);
      const mine = problems.slice();
      state.tabs.forEach(function (tab) {
        const all = pages_(tab.name), ids = {};
        all.forEach(function (x) { ids[x.id] = true; });
        const out = Object.keys(mirror).filter(function (k) { return k.indexOf(tab.name + "|") === 0 && !ids[k.split("|")[1]]; }).map(function (k) { return { tab: tab.name, id: k.split("|")[1] }; });
        changed += apply_(state, mirror, before, all, out, mine, problems);
      });
    } else {
      problems = problems.concat(got.problems);
      changed += apply_(state, mirror, before, got.rows, got.removed, got.problems, problems);
    }
  } while (i < jobs.length);
  delete mirror["#adding"];
  if (changed || jobs.length || unsure.length || got.rev !== state.rev) saveMirror_(mirror);
  problems = problems.filter(function (p) { return !(p.strange && mirror[p.tab + "|" + p.id]); });
  if (got.rev !== state.rev || got.today !== state.today || jobs.length) asks_();
  remember_({ rev: got.rev, loaded: got.loaded, today: got.today });
  mark_(state, problems);
  const parts = [edits.length && edits.length + " edited", adds.length && adds.length + " new", gone.length && gone.length + " removed here"].filter(Boolean);
  return { quiet: !parts.length && !changed && !problems.length, words: parts.length || changed ? "Synced. " + (parts.length ? "Sent " + parts.join(", ") + ". " : "") + (changed ? changed + " rows updated here." : "") : "Synced. Nothing had changed.", problems: problems };
}

// Writes the CRM's answer into the Sheet. A cell typed in while the sync was running is left
// alone, and stays marked as not yet synced, so the next run treats it as a new edit.
function apply_(state, mirror, before, rows, removed, mine, problems) {
  if (!rows.length && !removed.length) return 0;
  let changed = 0;
  const kept = {};
  mine.forEach(function (p) { if (p.keep && !p.back) kept[p.id || p.key] = true; });
  state.tabs.forEach(function (tab) {
    const list = rows.filter(function (x) { return x.tab === tab.name; }), out = removed.filter(function (x) { return x.tab === tab.name; });
    if (!list.length && !out.length) return;
    const now = read_(tab), at = {}, then = {}, fresh = [];
    now.rows.forEach(function (row) { if (row.id && !at[row.id]) at[row.id] = row; });
    before[tab.name].rows.forEach(function (row) { if (row.id && !then[row.id]) then[row.id] = row; });
    list.forEach(function (x) {
      if (kept[x.id] || (x.key && kept[x.key])) return;
      const key = tab.name + "|" + x.id, row = (x.key && at[x.key]) || at[x.id], start = (x.key && then[x.key]) || then[x.id];
      if (!row) { fresh.push(x); mirror[key] = x.cells; changed++; return; }
      if (x.key && row.id === x.key) now.sheet.getRange(row.r, now.idAt).setValue(x.id);
      const known = {}, was = mirror[key] || {};
      let wrote = false;
      tab.columns.forEach(function (c) {
        const typed = start && row.cells[c.name] !== start.cells[c.name];
        if (typed) { known[c.name] = was[c.name] === undefined ? start.cells[c.name] : was[c.name]; return; }
        known[c.name] = x.cells[c.name];
        if (row.cells[c.name] !== x.cells[c.name]) { now.sheet.getRange(row.r, now.at[c.name]).setValue(safe_(x.cells[c.name])); wrote = true; }
      });
      mirror[key] = known;
      // What was just written is the starting point for the next part of this run.
      if (start) start.cells = JSON.parse(JSON.stringify(Object.assign({}, start.cells, known)));
      if (wrote) changed++;
    });
    if (fresh.length) {
      // Remembered before they are written. If this run is cut off here, the next one knows these
      // rows were on their way, and can still tell what he typed on them.
      mirror["#adding"] = (mirror["#adding"] || []).concat(fresh.map(function (x) { return tab.name + "|" + x.id; }));
      saveMirror_(mirror);
      const top = now.last + 1, width = now.width;
      if (now.sheet.getMaxRows() < top + fresh.length - 1) now.sheet.insertRowsAfter(now.sheet.getMaxRows(), top + fresh.length - 1 - now.sheet.getMaxRows());
      now.sheet.getRange(top, 1, fresh.length, width).setValues(fresh.map(function (x) { const line = Array(width).fill(""); line[now.idAt - 1] = x.id; tab.columns.forEach(function (c) { line[now.at[c.name] - 1] = safe_(x.cells[c.name]); }); return line; }));
      fresh.forEach(function (x, k) { before[tab.name].rows.push({ r: top + k, id: x.id, cells: x.cells }); });
    }
    out.map(function (x) { return at[x.id]; }).filter(Boolean).sort(function (a, b) { return b.r - a.r; }).forEach(function (row) {
      const start = then[row.id];
      // Something typed on a row that was archived meanwhile is not thrown away.
      if (start && Object.keys(differs_(tab, start.cells, row.cells)).length) return void problems.push({ tab: tab.name, id: row.id, say: "This record was archived on the website while you were editing it. Restore it there, or delete the row." });
      now.sheet.deleteRow(row.r);
      changed++;
    });
    out.forEach(function (x) { delete mirror[tab.name + "|" + x.id]; });
    SpreadsheetApp.flush();
  });
  return changed;
}

// Reading the Sheet -----------------------------------------------------------------
function book_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function text_(v) {
  if (v === null || v === undefined) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, book_().getSpreadsheetTimeZone(), "yyyy-MM-dd");
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v).replace(/\r\n?/g, "\n").trim().replace(/^'(?=[=+\-@])/, "");
}
// Words from an email or a website must never run as a formula.
function safe_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }
function read_(tab) {
  const sheet = book_().getSheetByName(tab.name);
  if (!sheet) throw new Error("The " + tab.name + " tab is missing. Undo the deletion, or choose CRM, then Rebuild every tab.");
  const all = sheet.getDataRange().getValues(), heads = all[0].map(text_), at = {}, rows = [];
  ["ID"].concat(tab.columns.map(function (c) { return c.name; })).forEach(function (h) {
    const n = heads.indexOf(h);
    if (n < 0) throw new Error("The " + tab.name + " tab has lost its " + h + " heading. Put it back in row 1, then sync again.");
    if (heads.lastIndexOf(h) !== n) throw new Error("The " + tab.name + " tab has two columns called " + h + ". Rename one, then sync again.");
    at[h] = n + 1;
  });
  for (let r = 1; r < all.length; r++) {
    const cells = {};
    tab.columns.forEach(function (c) { cells[c.name] = text_(all[r][at[c.name] - 1]); });
    rows.push({ r: r + 1, id: text_(all[r][at.ID - 1]), cells: cells });
  }
  return { sheet: sheet, at: at, idAt: at.ID, rows: rows, last: all.length, width: heads.length };
}
function filled_(tab, row) { return tab.columns.some(function (c) { return !c.locked && row.cells[c.name]; }); }
function differs_(tab, was, now) {
  const set = {};
  tab.columns.forEach(function (c) { const a = was[c.name] === undefined ? "" : was[c.name]; if (now[c.name] !== a) set[c.name] = [a, now[c.name]]; });
  return set;
}

// What each row looked like after the last sync, on a hidden tab. This is how an edit made here
// is told apart from one made on the website.
function mirror_() {
  const sheet = book_().getSheetByName(SYNCED), out = {};
  if (!sheet || !sheet.getLastRow()) return out;
  sheet.getRange(1, 1, sheet.getLastRow(), 2).getValues().forEach(function (r) { if (r[0]) out[r[0]] = JSON.parse(r[1]); });
  return out;
}
function saveMirror_(mirror) {
  const rows = Object.keys(mirror).map(function (k) { return [k, JSON.stringify(mirror[k])]; });
  let sheet = book_().getSheetByName(SYNCED);
  if (!sheet) { sheet = book_().insertSheet(SYNCED); sheet.hideSheet(); }
  const old = sheet.getLastRow();
  if (rows.length) {
    if (sheet.getMaxRows() < rows.length) sheet.insertRowsAfter(sheet.getMaxRows(), rows.length - sheet.getMaxRows());
    sheet.getRange(1, 1, rows.length, 2).setNumberFormat("@").setValues(rows);
  }
  if (old > rows.length) sheet.getRange(rows.length + 1, 1, old - rows.length, 2).clearContent();
}

// Talking to the CRM ------------------------------------------------------------------
function ask_(body) {
  let res;
  for (let n = 0; ; n++) {
    res = UrlFetchApp.fetch(SITE + "/sync", { method: "post", contentType: "application/json", headers: { Authorization: "Bearer " + state_().key }, payload: JSON.stringify(body), muteHttpExceptions: true, followRedirects: false });
    const code = res.getResponseCode();
    // Sending the same thing again is safe, so a brief outage is simply retried.
    if (code < 500 || n > 1) break;
    Utilities.sleep(1500 * (n + 1));
  }
  let got;
  try { got = JSON.parse(res.getContentText()); } catch (e) { throw new Error("The CRM did not answer properly. The next sync tries again."); }
  if (res.getResponseCode() !== 200) throw new Error(got.error || "The CRM refused the sync.");
  return got;
}
function pages_(tab) {
  let rows = [], after = "";
  do { const got = ask_({ step: "fill", tab: tab, after: after }); rows = rows.concat(got.rows); after = got.next; } while (after);
  return rows;
}
function state_() { const p = PropertiesService.getDocumentProperties(), s = JSON.parse(p.getProperty("state") || "{}"); s.key = p.getProperty("key"); return s; }
function remember_(set) { const p = PropertiesService.getDocumentProperties(); p.setProperty("state", JSON.stringify(Object.assign(JSON.parse(p.getProperty("state") || "{}"), set))); }

// Setting up --------------------------------------------------------------------------
function connect() {
  const ui = SpreadsheetApp.getUi(), got = ui.prompt("Connect to the CRM", "On the CRM website, open Settings, then Connect the Sheet. Copy the key it shows, and paste it here.", ui.ButtonSet.OK_CANCEL);
  if (got.getSelectedButton() !== ui.Button.OK) return;
  const key = got.getResponseText().trim();
  if (!/^sheet_[\w-]{43}$/.test(key)) return tell_("That is not a Sheet key. It starts with sheet_ and is 49 characters long.");
  PropertiesService.getDocumentProperties().setProperty("key", key);
  rebuild();
}
// Fills every tab from the CRM. Tabs that already hold something are kept as hidden copies.
function rebuild() {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return tell_("A sync is running. Try again in a minute.");
  try {
    const got = ask_({ step: "layout" }), mirror = {}, stamp = Utilities.formatDate(new Date(), book_().getSpreadsheetTimeZone(), "yyyy-MM-dd HHmm");
    got.tabs.forEach(function (tab) {
      const old = book_().getSheetByName(tab.name);
      if (old && old.getLastRow() > 1) { old.setName(tab.name + " before " + stamp); old.hideSheet(); } else if (old) old.setName("_old " + tab.name + stamp);
      const sheet = book_().insertSheet(tab.name), rows = pages_(tab.name);
      if (old && old.getLastRow() <= 1) book_().deleteSheet(old);
      draw_(sheet, tab, rows);
      rows.forEach(function (x) { mirror[tab.name + "|" + x.id] = x.cells; });
    });
    // Names of firms and people can be picked from their own tabs.
    got.tabs.forEach(function (tab) { tab.columns.forEach(function (c, i) { const from = c.list && book_().getSheetByName(c.list); if (from) book_().getSheetByName(tab.name).getRange(2, i + 2, book_().getSheetByName(tab.name).getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(from.getRange(2, 2, from.getMaxRows() - 1, 1), true).setAllowInvalid(true).build()); }); });
    const spare = book_().getSheetByName("Sheet1");
    if (spare && !spare.getLastRow()) book_().deleteSheet(spare);
    mirror["#tabs"] = got.tabs;
    saveMirror_(mirror);
    // The number from before the tabs were read. Anything saved meanwhile comes with the next sync.
    remember_({ rev: got.rev, loaded: got.loaded, today: got.today, marked: [] });
    asks_();
    timers_();
    log_("Connected. " + (Object.keys(mirror).length - 1) + " rows filled in. It now syncs every 15 minutes.", []);
    const front = book_().getSheetByName(got.tabs[0].name);
    if (front) book_().setActiveSheet(front);
    tell_("Connected. The Sheet now syncs every 15 minutes, and a backup is saved to your Drive each day something changed.");
  } catch (e) {
    tell_("Not connected. " + e.message);
    throw e;
  } finally {
    lock.releaseLock();
  }
}
function draw_(sheet, tab, rows) {
  const width = tab.columns.length + 1, need = Math.max(rows.length + 200, 300);
  if (sheet.getMaxColumns() < width) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());
  if (sheet.getMaxRows() < need) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  sheet.getRange(1, 1, 1, width).setValues([["ID"].concat(tab.columns.map(function (c) { return c.name; }))]).setFontWeight("bold").setBackground(HEAD).setFontColor("#ffffff");
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(2);
  // Formats come first, so words such as 1-2 stay words and dates become dates.
  sheet.getRange(2, 1, need - 1, 1).setNumberFormat("@").setBackground(GREY).setFontColor("#667085");
  sheet.setColumnWidth(1, 64);
  tab.columns.forEach(function (c, i) {
    const range = sheet.getRange(2, i + 2, need - 1, 1).setNumberFormat(c.as === "date" ? "yyyy-mm-dd" : c.as === "number" ? "0" : "@").setVerticalAlignment("top");
    sheet.setColumnWidth(i + 2, c.as === "long" ? 280 : c.as === "date" ? 110 : i === 0 ? 180 : 150);
    range.setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
    if (c.locked) range.setBackground(GREY).setFontColor("#667085");
    // A list helps with typing. A wrong word is still allowed, and the CRM then says what fits.
    if (c.choices) range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(c.choices, true).setAllowInvalid(true).build());
  });
  if (rows.length) sheet.getRange(2, 1, rows.length, width).setValues(rows.map(function (x) { return [x.id].concat(tab.columns.map(function (c) { return safe_(x.cells[c.name]); })); }));
  const locked = tab.columns.map(function (c, i) { return c.locked ? i + 2 : 0; }).filter(Boolean);
  [1].concat(locked).forEach(function (n) { sheet.getRange(1, n, need, 1).protect().setDescription("Worked out by the CRM").setWarningOnly(true); });
}
function timers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (["timed", "backup"].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("timed").timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger("backup").timeBased().everyDays(1).atHour(3).create();
}
function stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  PropertiesService.getDocumentProperties().deleteProperty("key");
  tell_("Stopped. The rows stay here, and nothing is sent or received until you connect again.");
}

// What you see ---------------------------------------------------------------------------
function tell_(words) { try { book_().toast(words, "CRM", 8); } catch (e) {} }
function mark_(state, problems) {
  // Marks from the last run are cleared first, so a fixed row stops looking broken.
  const marked = [], was = state.marked || [];
  state.tabs.forEach(function (tab) {
    const list = problems.filter(function (p) { return p.tab === tab.name; }), old = was.filter(function (m) { return m.tab === tab.name; });
    if (!list.length && !old.length) return;
    const now = read_(tab);
    now.rows.forEach(function (row) { if (old.some(function (m) { return m.id === row.id || (m.key && m.r === row.r); })) now.sheet.getRange(row.r, now.idAt).clearNote().setBackground(GREY); });
    list.forEach(function (p) {
      const id = p.id || p.key, row = p.r && now.rows[p.r - 2] && now.rows[p.r - 2].id === id ? now.rows[p.r - 2] : now.rows.filter(function (x) { return x.id === id; })[0];
      if (!row) return;
      now.sheet.getRange(row.r, now.idAt).setNote(p.say).setBackground(AMBER);
      marked.push({ tab: tab.name, id: id, r: row.r, key: /^new-/.test(id) });
    });
  });
  remember_({ marked: marked.slice(0, 60) });
}
function log_(words, problems, quiet) {
  let sheet = book_().getSheetByName(LOG);
  // Most runs find nothing new. They only move the time, so the list below stays worth reading.
  if (quiet && sheet) return void sheet.getRange(1, 2).setValue(Utilities.formatDate(new Date(), book_().getSpreadsheetTimeZone(), "yyyy-MM-dd HH:mm"));
  if (!sheet) { sheet = book_().insertSheet(LOG); sheet.setColumnWidth(1, 150); sheet.setColumnWidth(2, 120); sheet.setColumnWidth(3, 90); sheet.setColumnWidth(4, 620); }
  const now = Utilities.formatDate(new Date(), book_().getSpreadsheetTimeZone(), "yyyy-MM-dd HH:mm"), old = sheet.getLastRow() > 5 ? sheet.getRange(1, 1, sheet.getLastRow(), 4).getValues() : [];
  const from = old.map(function (r) { return r[0]; }).indexOf("Earlier runs"), history = [[now, "", "", words]].concat(from >= 0 ? old.slice(from + 1).filter(function (r) { return r[0]; }) : []).slice(0, 60);
  // When a run fails, what was waiting before it is still waiting.
  const list = problems ? problems.map(function (p) { return [p.tab, p.id || "New row", "", p.say]; }) : from > 4 ? old.slice(4, from - 1) : [];
  const rows = [["Last run", now, "", words], ["", "", "", ""], ["Rows to look at", String(list.length), "", list.length ? "Fix the row here, then sync again. Nothing you typed was lost." : "None. Everything here matches the CRM."], ["Tab", "ID", "", "What to do"]].concat(list, [["", "", "", ""], ["Earlier runs", "", "", ""]], history);
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length, 4).setNumberFormat("@").setValues(rows.map(function (r) { return r.map(function (v) { return safe_(text_(v)); }); }));
  sheet.getRange(1, 1, 4, 4).setFontWeight("bold");
}
// Open questions, read only. Answer them on the website or in a chat with an assistant.
function asks_() {
  const got = ask_({ step: "waiting" }).waiting, heads = ["ID", "Question", "What is known", "Answers to choose from", "Priority", "Answer by", "About"];
  let sheet = book_().getSheetByName(ASKS);
  if (!sheet) { sheet = book_().insertSheet(ASKS); [90, 380, 380, 380, 80, 90, 200].forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); }); sheet.setFrozenRows(1); }
  sheet.clearContents();
  const rows = [heads].concat(got.map(function (q) { return [q.id, q.ask, q.known, q.choices, q.priority, q.by, q.about].map(function (v) { return safe_(text_(v)); }); }));
  sheet.getRange(1, 1, rows.length, heads.length).setNumberFormat("@").setValues(rows);
  sheet.getRange(1, 1, 1, heads.length).setFontWeight("bold");
}

// A full copy of the CRM in your Drive, each day something changed. The same file restores the
// whole CRM into an empty copy. The script can only see files it made itself.
function backup() {
  const state = state_();
  if (!state.key || state.saved === state.rev) return;
  const parts = function (part) { let rows = [], after = ""; do { const got = ask_({ step: "backup", part: part, after: after }); rows = rows.concat(got.rows); after = got.rows.length ? got.next : null; } while (after !== null); return rows; };
  const all = ask_({ step: "backup", part: "records" }), keys = ["seq", "request", "at", "who", "reason", "summary", "undoes", "undone"], day = new Date().toISOString().slice(0, 10);
  const file = { app: "high-finance-crm", format: +all.settings.schema, made_up: all.settings.records === "made-up", at: new Date().toISOString(), rev: all.rev, tables: all.tables, changes: parts("changes").map(function (r) { const o = {}; keys.forEach(function (k, i) { o[k] = r[i]; }); return o; }), revisions: parts("revisions") };
  const name = "high-finance-backup-" + day + ".json", zip = Utilities.zip([Utilities.newBlob(JSON.stringify(file), "application/json", name)], name + ".zip"), token = ScriptApp.getOAuthToken(), api = "https://www.googleapis.com/";
  const call = function (path, options) { const res = UrlFetchApp.fetch(api + path, Object.assign({ headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true }, options)); if (res.getResponseCode() >= 300) throw new Error("The backup was not saved. Drive answered " + res.getResponseCode() + "."); return JSON.parse(res.getContentText()); };
  const folder = state.folder || call("drive/v3/files", { method: "post", contentType: "application/json", payload: JSON.stringify({ name: "High Finance CRM backups", mimeType: "application/vnd.google-apps.folder" }) }).id;
  remember_({ folder: folder });
  const edge = "crm" + Utilities.getUuid(), head = "--" + edge + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify({ name: zip.getName(), parents: [folder] }) + "\r\n--" + edge + "\r\nContent-Type: application/zip\r\n\r\n";
  call("upload/drive/v3/files?uploadType=multipart", { method: "post", contentType: "multipart/related; boundary=" + edge, payload: Utilities.newBlob(head).getBytes().concat(zip.getBytes(), Utilities.newBlob("\r\n--" + edge + "--").getBytes()) });
  remember_({ saved: all.rev });
}
