// Loads a prepared import into an EMPTY database, once. It is deployed for the load and deleted
// right after. It has no public address: only a private binding inside the account can call it,
// and it accepts nothing but the exact parts listed, by fingerprint, in the plan it came with.
//
// Rows arrive in small parts of plain, readable JSON. The first version of every record is then
// written by the database itself, so nothing has to be sent twice.
import { WorkerEntrypoint } from "cloudflare:workers";
import { PLAN } from "./plan.js";

const { tables: TABLES, parts, seqs, changes, settings, prints, archived } = PLAN;
const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, "0")).join("");

export class Load extends WorkerEntrypoint {
  db = this.env.DB;
  async columns(type) { return (await this.db.prepare(`SELECT name FROM pragma_table_info('${TABLES[type]}') ORDER BY cid`).all()).results.map((r) => r.name); }
  async state() {
    const set = Object.fromEntries((await this.db.prepare("SELECT name, value FROM settings").all()).results.map((r) => [r.name, r.value])), saves = await this.db.prepare("SELECT count(*) AS n FROM changes").first("n");
    return { set, saves };
  }
  async loading() {
    const { set, saves } = await this.state();
    if (set.restoring !== "yes" || saves) throw new Error("Begin the load first.");
  }
  // One line of text says which step to take, such as "begin", "part 3" or "compare 1".
  async step(line, text) {
    const [what, a, b, ...more] = String(line).split(" ");
    if (what === "call") return this.env[a === "real" ? "CRM" : "TEST"].call(b, JSON.parse(more.join(" ") || "{}"), "claude");
    return ["begin", "part", "finish", "compare", "state"].includes(what) ? this[what](+a, text) : { unknown: what };
  }
  // The CRM makes its own tables on the first call. Nothing is ever loaded over existing records.
  async begin() {
    await this.env.CRM.call("today", {}, "claude");
    const { set, saves } = await this.state();
    if (saves || set.records === "real") throw new Error("This database already holds records.");
    await this.db.batch([this.db.prepare("INSERT INTO settings (name, value) VALUES ('restoring', 'yes') ON CONFLICT(name) DO UPDATE SET value = 'yes'"), this.db.prepare("DELETE FROM kept")]);
    return { ready: true, parts: parts.length };
  }
  // The version, the archive mark and the time are the same for every row, so they are not sent.
  async part(n, json) {
    await this.loading();
    if (!parts[n - 1] || !(await sha(json ?? "")).startsWith(parts[n - 1])) throw new Error("This part arrived damaged, or it is not the one that was prepared.");
    const list = [this.db.prepare("PRAGMA defer_foreign_keys = on")], kinds = Object.keys(JSON.parse(json)), at = changes[0][2];
    for (const t of kinds) { const cols = await this.columns(t); list.push(this.db.prepare(`INSERT INTO ${TABLES[t]} (${cols}) SELECT ${cols.slice(0, -3).map((_, i) => `value ->> ${i}`)}, 1, 0, ?2 FROM json_each(?1, '$.${t}') WHERE true ON CONFLICT(id) DO NOTHING`).bind(json, at)); }
    const r = await this.db.batch(list);
    return { part: n, added: Object.fromEntries(kinds.map((t, i) => [t, r[i + 1].meta.changes])), written: r.reduce((n, x) => n + (x.meta.rows_written ?? 0), 0) };
  }
  // Everything that turns this into a live database happens in one all-or-nothing step.
  async finish() {
    await this.loading();
    const list = [this.db.prepare("INSERT INTO changes (seq, request, at, who, reason, summary) SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4, value ->> 5 FROM json_each(?)").bind(JSON.stringify(changes))];
    for (const [type, id] of archived) list.push(this.db.prepare(`UPDATE ${TABLES[type]} SET archived = 1 WHERE id = ?`).bind(id));
    for (const type of Object.keys(TABLES)) {
      const cols = await this.columns(type);
      list.push(this.db.prepare(`INSERT INTO revisions (type, id, version, seq, body) SELECT '${type}', id, version, ?, json_object(${cols.map((c) => `'${c}', ${c}`)}) FROM ${TABLES[type]}`).bind(seqs[type]), this.db.prepare(`INSERT INTO counters (type, n) SELECT '${type}', max(CAST(substr(id, 2) AS INTEGER)) FROM ${TABLES[type]} HAVING count(*) > 0 ON CONFLICT(type) DO UPDATE SET n = excluded.n`));
    }
    for (const [name, value] of Object.entries({ ...settings, records: "real", loaded: crypto.randomUUID() })) list.push(this.db.prepare("INSERT INTO settings (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value").bind(name, value));
    const r = await this.db.batch([...list, this.db.prepare("DELETE FROM settings WHERE name = 'restoring'")]);
    return { written: r.reduce((n, x) => n + (x.meta.rows_written ?? 0), 0), saves: (await this.state()).saves };
  }
  // Compares every row with the file it came from, by fingerprint, and every first version with its
  // record. It takes the kinds in groups of six, to stay small.
  async compare(group) {
    const kinds = Object.keys(TABLES).slice((group - 1) * 6, group * 6), out = {};
    for (const t of kinds) {
      const cols = await this.columns(t), got = []; let after = "", n = 0;
      for (;;) { const rows = await this.db.prepare(`SELECT * FROM ${TABLES[t]} WHERE id > ? ORDER BY id LIMIT 300`).bind(after).raw(); if (rows.length) got.push((await sha(JSON.stringify([cols, rows]))).slice(0, 16)); n += rows.length; if (rows.length < 300) break; after = rows.at(-1)[0]; }
      const versions = await this.db.prepare(`SELECT count(*) AS n FROM ${TABLES[t]} t JOIN revisions r ON r.type = '${t}' AND r.id = t.id AND r.version = t.version AND r.body = json_object(${cols.map((c) => `'${c}', t.${c}`)})`).first("n");
      out[t] = { rows: n, same: got.join() === prints[t].join(), versions };
    }
    return { group, of: Math.ceil(Object.keys(TABLES).length / 6), ...out };
  }
}
export default { fetch: () => new Response("Not found", { status: 404 }) };
