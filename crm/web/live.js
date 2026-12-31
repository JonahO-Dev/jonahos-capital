// Talks to the private server.
import { ORDER, SCHEMA, columns, current } from "../shared/model.js";
import { run } from "./app.js";

async function ask(path, body) {
  let res;
  try {
    res = await fetch("/api/" + path, body === undefined ? { cache: "no-cache" } : { method: "POST", headers: { "Content-Type": "application/json", "X-CRM": "1" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Not saved. Check your connection, then try again.");
  }
  if (res.status === 401) location.reload();
  const data = await res.json().catch(() => ({ error: "The server sent something unreadable. Try again." }));
  if (!res.ok) throw Object.assign(new Error(data.error), { code: data.code, more: data });
  return data;
}
const pages = async (part, progress) => {
  const rows = [];
  for (let after = ""; after !== null; ) {
    const got = await ask(`backup?part=${part}&after=${after}`);
    rows.push(...got.rows);
    after = got.rows.length ? got.next : null;
    progress(`Collected ${rows.length} ${part}`);
  }
  return rows;
};
const LOG = ["seq", "request", "at", "who", "reason", "summary", "undoes", "undone"];
let tag = "";
const api = {
  // The server is told which version this page has, and answers with nothing, a little, or everything.
  async load(rev, prep) {
    const res = await fetch(`/api/load?part=1&v=${SCHEMA}${prep ? "&prep=1" : ""}`, { cache: "no-store", headers: rev && tag ? { "If-None-Match": tag } : {} });
    if (res.status === 304) return null;
    if (res.status === 401) location.reload();
    if (!res.ok) throw new Error("The records did not load. Reload the page.");
    tag = res.headers.get("ETag") ?? "";
    return res.json();
  },
  prep: () => ask("prep"),
  details: (id) => ask("details?id=" + id),
  save: (body) => ask("commit", body),
  changes: (before) => ask("changes" + (before ? "?before=" + before : "")),
  history: (type, id) => ask(`history?type=${type}&id=${id}`),
  settings: (set) => ask("settings", set),
  proofs: (by, id) => ask(`proofs?by=${by}&id=${id}`),
  sheet: (how) => ask("sheet", how),
  mail: (how) => ask("mail", how),
  async backup(progress) {
    const all = await ask("backup?part=records&v=" + SCHEMA);
    const file = { app: "high-finance-crm", format: SCHEMA, made_up: all.settings.records === "made-up", at: new Date().toISOString(), rev: all.rev, tables: all.tables, changes: (await pages("changes", progress)).map((r) => Object.fromEntries(LOG.map((k, i) => [k, r[i]]))), revisions: await pages("revisions", progress) };
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" })), download: `high-finance-backup-${file.at.slice(0, 10)}.json` });
    link.click();
    URL.revokeObjectURL(link.href);
    progress("The backup is in your downloads. It holds every record, so keep it private.");
  },
  async restore(file, progress) {
    if (file.app !== "high-finance-crm") throw new Error("That file is not a backup from this CRM.");
    file = current(file);
    await ask("restore", { step: "begin", made_up: file.made_up });
    // A firm must arrive after the firm it is part of.
    const at = columns("firm").indexOf("parent"), firms = file.tables.firm ?? [], by = new Map(firms.map((r) => [r[0], r]));
    const depth = (r, n = 0) => (r?.[at] && n < 9 ? depth(by.get(r[at]), n + 1) : n);
    file.tables.firm = [...firms].sort((a, b) => depth(a) - depth(b));
    const parts = [["changes", file.changes.map((c) => LOG.map((k) => c[k] ?? null))], ...ORDER.map((t) => [t, file.tables[t] ?? []]), ["revisions", file.revisions]];
    // Each request holds up to 250 rows, and less when the rows are long.
    for (const [type, rows] of parts) for (let i = 0; i < rows.length; ) {
      let n = 0, size = 0;
      while (n < 250 && i + n < rows.length && size < 5e5) size += JSON.stringify(rows[i + n++]).length;
      await ask("restore", { step: "rows", type, rows: rows.slice(i, i += n) });
      progress(`Restoring ${type}`);
    }
    await ask("restore", { step: "finish" });
  },
  async reset(today, progress) {
    const { madeUp } = await import("./made-up.js");
    await api.restore((await madeUp(today)).file({ made_up: true }), progress);
  },
};
const root = document.getElementById("app");
run(api, root).catch((e) => { root.textContent = e.message; });
