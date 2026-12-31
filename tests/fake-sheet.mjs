// A stand-in for Google Sheets, just large enough to run sheet/Code.gs outside Google. It is
// strict on purpose: dates come back as dates, and text that would run as a formula is reported.
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

export function fake({ site, zone = "America/Los_Angeles" }) {
  const g = { sheets: [], formulas: [], props: {}, triggers: [], toasts: [], drive: [], locked: false, net: {}, calls: 0, prompt: "" };
  const day = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const take = (v, format) => {
    if (typeof v !== "string") return v ?? "";
    if (/^'/.test(v)) return v.slice(1);
    if (/^[=+\-@]/.test(v)) { g.formulas.push(v); return "#FORMULA"; }
    if (format === "yyyy-mm-dd" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return day(v);
    if (format === "0" && /^\d+$/.test(v)) return Number(v);
    return v;
  };
  class Range {
    constructor(sheet, r, c, h, w) { Object.assign(this, { sheet, r, c, h, w }); if (r < 1 || c < 1 || r + h - 1 > sheet.rows || c + w - 1 > sheet.cols) throw new Error(`Those cells are outside ${sheet.name}: ${[r, c, h, w]} of ${sheet.rows} by ${sheet.cols}`); }
    each(f) { for (let i = 0; i < this.h; i++) for (let j = 0; j < this.w; j++) f(this.r + i, this.c + j, i, j); return this; }
    getValues() { const out = Array.from({ length: this.h }, () => Array(this.w).fill("")); this.each((r, c, i, j) => { out[i][j] = this.sheet.at(r, c); }); return out; }
    setValues(v) { if (v.length !== this.h || v.some((l) => l.length !== this.w)) throw new Error("The size of the data does not match the range"); return this.each((r, c, i, j) => this.sheet.put(r, c, take(v[i][j], this.sheet.formats[r + "," + c] ?? this.sheet.formats["c" + c]))); }
    setValue(v) { return this.each((r, c) => this.sheet.put(r, c, take(v, this.sheet.formats[r + "," + c] ?? this.sheet.formats["c" + c]))); }
    setNumberFormat(f) { if (this.h > 50 && this.w === 1) this.sheet.formats["c" + this.c] = f; else this.each((r, c) => { this.sheet.formats[r + "," + c] = f; }); return this; }
    clearContent() { return this.each((r, c) => this.sheet.put(r, c, "")); }
    setNote(n) { return this.each((r, c) => { this.sheet.notes[r + "," + c] = n; }); }
    clearNote() { return this.each((r, c) => { delete this.sheet.notes[r + "," + c]; }); }
    protect() { return { setDescription() { return this; }, setWarningOnly() { return this; } }; }
  }
  for (const k of ["setFontWeight", "setBackground", "setFontColor", "setVerticalAlignment", "setWrapStrategy", "setDataValidation"]) Range.prototype[k] = function () { return this; };
  class Sheet {
    constructor(name) { Object.assign(this, { name, grid: [], rows: 1000, cols: 26, notes: {}, formats: {}, hidden: false }); }
    at(r, c) { return this.grid[r - 1]?.[c - 1] ?? ""; }
    put(r, c, v) { while (this.grid.length < r) this.grid.push([]); this.grid[r - 1][c - 1] = v; }
    getName() { return this.name; } setName(n) { if (g.sheets.some((s) => s !== this && s.name === n)) throw new Error("That name is taken"); this.name = n; return this; }
    getLastRow() { for (let r = this.grid.length; r > 0; r--) if (this.grid[r - 1].some((v) => v !== "" && v !== undefined)) return r; return 0; }
    getLastColumn() { return Math.max(0, ...this.grid.map((l) => l.reduce((n, v, i) => (v !== "" && v !== undefined ? i + 1 : n), 0))); }
    getMaxRows() { return this.rows; } getMaxColumns() { return this.cols; }
    getRange(r, c, h = 1, w = 1) { return new Range(this, r, c, h, w); }
    getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
    insertRowsAfter(_, n) { this.rows += n; } insertColumnsAfter(_, n) { this.cols += n; }
    deleteRow(r) { this.grid.splice(r - 1, 1); this.rows--; const notes = {}; for (const [k, v] of Object.entries(this.notes)) { const [a, b] = k.split(",").map(Number); if (a !== r) notes[(a > r ? a - 1 : a) + "," + b] = v; } this.notes = notes; }
    clearContents() { this.grid = []; } hideSheet() { this.hidden = true; } setFrozenRows() {} setFrozenColumns() {} setColumnWidth() {}
  }
  const book = { getSheetByName: (n) => g.sheets.find((s) => s.name === n) ?? null, insertSheet: (n) => { if (book.getSheetByName(n)) throw new Error(`A tab called ${n} exists`); const s = new Sheet(n); g.sheets.push(s); return s; }, deleteSheet: (s) => { g.sheets = g.sheets.filter((x) => x !== s); }, getSpreadsheetTimeZone: () => zone, setActiveSheet() {}, toast: (w) => g.toasts.push(w) };
  g.sheets.push(new Sheet("Sheet1"));
  const props = { getProperty: (k) => g.props[k] ?? null, setProperty: (k, v) => { if (String(v).length > 9000) throw new Error("That value is over Google's 9 KB limit"); g.props[k] = String(v); }, deleteProperty: (k) => { delete g.props[k]; } };
  const answer = (code, text) => ({ getResponseCode: () => code, getContentText: () => text });
  // The real server, asked over HTTPS and waited for, the way a script inside Google would.
  g.curl = (url, { method = "GET", headers = {}, body } = {}) => { const out = execFileSync("curl", ["-sk", "-X", method, url, ...Object.entries(headers).flatMap(([k, v]) => ["-H", `${k}: ${v}`]), "-w", "\n%{http_code}", ...(body === undefined ? [] : ["--data-binary", "@-"])], { input: body, maxBuffer: 1e8 }).toString(), at = out.lastIndexOf("\n"); return { status: +out.slice(at + 1), text: out.slice(0, at) }; };
  const ctx = vm.createContext({
    console, Object, JSON, Array, Math, Date, String, Number, Error,
    SpreadsheetApp: { getActiveSpreadsheet: () => book, flush() {}, WrapStrategy: { CLIP: 1 }, newDataValidation: () => { const v = { requireValueInList: (l) => { if (l.length > 500) throw new Error("Too many choices"); return v; }, requireValueInRange: () => v, setAllowInvalid: () => v, build: () => ({}) }; return v; }, getUi: () => ({ ButtonSet: { OK_CANCEL: 1 }, Button: { OK: 1 }, prompt: () => ({ getSelectedButton: () => 1, getResponseText: () => g.prompt }), createMenu: () => { const m = { addItem: () => m, addSeparator: () => m, addToUi() {} }; return m; } }) },
    PropertiesService: { getDocumentProperties: () => props },
    LockService: { getDocumentLock: () => ({ tryLock: () => !g.locked, releaseLock() {} }) },
    ScriptApp: { getProjectTriggers: () => g.triggers, deleteTrigger: (t) => { g.triggers = g.triggers.filter((x) => x !== t); }, newTrigger: (f) => { const t = { getHandlerFunction: () => f, timeBased: () => t, everyMinutes: (n) => { t.every = n; return t; }, everyDays: () => t, atHour: () => t, create: () => { g.triggers.push(t); return t; } }; return t; }, getOAuthToken: () => "drive-token" },
    Utilities: { getUuid: () => crypto.randomUUID(), sleep() {}, formatDate: (d, _, f) => { const p = (n) => String(n).padStart(2, "0"); return f.replace("yyyy", d.getFullYear()).replace("MM", p(d.getMonth() + 1)).replace("dd", p(d.getDate())).replace("HH", p(d.getHours())).replace("mm", p(d.getMinutes())); }, newBlob: (data, type, name) => ({ data, name, getBytes: () => [...Buffer.from(data)], getName: () => name }), zip: (list, name) => ({ data: list[0].data, getName: () => name, getBytes: () => [...Buffer.from(list[0].data)] }) },
    UrlFetchApp: { fetch: (url, o) => {
      g.calls++;
      if (url.startsWith("https://www.googleapis.com/")) { g.drive.push({ url, size: o.payload?.length, body: o.payload }); return answer(200, JSON.stringify({ id: "folder-1" })); }
      const net = g.net;
      if (net.down) return answer(503, "down");
      const ask = JSON.parse(o.payload), got = g.curl(url, { method: "POST", headers: { "Content-Type": o.contentType, ...o.headers }, body: o.payload });
      if (ask.step === "sync") { g.asked = ask; if (net.during) { const f = net.during; net.during = null; f(); } if (net.lose) { net.lose--; throw new Error("The connection was lost"); } }
      return answer(got.status, got.text);
    } },
  });
  vm.runInContext(readFileSync(new URL("../sheet/Code.gs", import.meta.url), "utf8").replace("https://YOUR-CRM.workers.dev", site), ctx);
  g.run = (name) => vm.runInContext(`${name}()`, ctx);
  g.sheet = (name) => book.getSheetByName(name);
  const heads = (t) => g.sheet(t).grid[0], show = (v) => (v instanceof Date ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}` : v === undefined ? "" : String(v));
  g.find = (tab, id) => g.sheet(tab).grid.findIndex((l) => l[heads(tab).indexOf("ID")] === id) + 1;
  g.read = (tab, id, h) => { const r = g.find(tab, id); return r ? show(g.sheet(tab).at(r, heads(tab).indexOf(h) + 1)) : null; };
  // Typing, the way he would: a date column turns 1/6/2027 into a date by itself.
  g.type = (tab, id, h, v) => { const r = typeof id === "number" ? id : g.find(tab, id), c = heads(tab).indexOf(h) + 1, m = String(v).match(/^(\d+)\/(\d+)\/(\d{4})$/); g.sheet(tab).put(r, c, m && g.sheet(tab).formats["c" + c] === "yyyy-mm-dd" ? new Date(+m[3], m[1] - 1, +m[2]) : v); };
  g.add = (tab, cells) => { const s = g.sheet(tab), r = s.getLastRow() + 1; for (const [h, v] of Object.entries(cells)) g.type(tab, r, h, v); return r; };
  g.note = (tab, id) => g.sheet(tab).notes[`${g.find(tab, id)},${heads(tab).indexOf("ID") + 1}`];
  g.table = (tab) => Object.fromEntries(g.sheet(tab).grid.slice(1).filter((l) => l[heads(tab).indexOf("ID")]).map((l) => [l[heads(tab).indexOf("ID")], Object.fromEntries(heads(tab).map((h, i) => [h, show(l[i])]).filter(([h]) => h && h !== "ID"))]));
  return g;
}
