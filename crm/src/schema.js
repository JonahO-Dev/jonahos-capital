// The database, written out from the record definitions, so the two always match.
// The site creates these tables itself the first time he signs in.
import { ORDER, SCHEMA, TYPES, columns, typesAt } from "../shared/model.js";

const q = (s) => `'${s.replaceAll("'", "''")}'`;
const line = (k, f) => {
  const must = f.need ? " NOT NULL" : "", col = `${k} ${["num", "yes"].includes(f.as) ? "INTEGER" : "TEXT"}${must}`;
  if (f.as === "link") return `${col} REFERENCES ${TYPES[f.to].table}(id)`;
  const check = { pick: () => `${k} IN (${f.values.map(q)})`, date: () => `${k} GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'`, num: () => `${k} BETWEEN ${f.min} AND ${f.max}`, yes: () => `${k} IN (0, 1)` }[f.as];
  return `${col} CHECK (${check ? check() : `length(${k}) <= ${f.max ?? 40}`})`;
};
const records = (types = ORDER) => {
  const out = [];
  for (const type of types) {
    const { table, fields, one, code } = TYPES[type];
    out.push(`CREATE TABLE ${table} (${[`id TEXT PRIMARY KEY CHECK (id GLOB '${code}[0-9][0-9][0-9][0-9]*')`, ...Object.entries(fields).map(([k, f]) => line(k, f)), "version INTEGER NOT NULL CHECK (version > 0)", "archived INTEGER NOT NULL CHECK (archived IN (0, 1))", "updated_at TEXT NOT NULL"].join(", ")}) STRICT, WITHOUT ROWID`);
    if (one) out.push(`CREATE UNIQUE INDEX one_${type} ON ${table}(${[one.by, ...one.and].map((k) => (fields[k].need ? k : `coalesce(${k}, '')`))}) WHERE ${one.by} IS NOT NULL${one.ever ? "" : " AND archived = 0"}`);
    for (const [k, f] of Object.entries(fields)) if (f.as === "link" || k === one?.by) out.push(`CREATE INDEX ${table}_${k} ON ${table}(${k})`);
  }
  return out;
};
// Answers worked out once and read many times, such as the morning list. Each one carries the
// change number and the day it was worked out for, so an old answer is never given.
const KEPT = "CREATE TABLE kept (name TEXT PRIMARY KEY, stamp TEXT NOT NULL, body TEXT NOT NULL) STRICT, WITHOUT ROWID";
export const schema = () => [...records(),
    // Every save, in order. One request number can only ever be saved once.
    "CREATE TABLE changes (seq INTEGER PRIMARY KEY AUTOINCREMENT, request TEXT NOT NULL UNIQUE, at TEXT NOT NULL, who TEXT NOT NULL, reason TEXT, summary TEXT NOT NULL, undoes INTEGER REFERENCES changes(seq), undone INTEGER REFERENCES changes(seq)) STRICT",
    // The full record after each save. Two saves can never claim the same version of the
    // same record, which is what stops one edit from erasing another.
    "CREATE TABLE revisions (type TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL, seq INTEGER NOT NULL REFERENCES changes(seq), body TEXT NOT NULL CHECK (json_valid(body)), PRIMARY KEY (type, id, version)) STRICT, WITHOUT ROWID",
    "CREATE INDEX revisions_seq ON revisions(seq)",
    "CREATE TRIGGER revisions_stay BEFORE UPDATE ON revisions BEGIN SELECT RAISE(ABORT, 'history cannot be rewritten'); END",
    "CREATE TABLE counters (type TEXT PRIMARY KEY, n INTEGER NOT NULL) STRICT, WITHOUT ROWID",
    "CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT, WITHOUT ROWID",
    KEPT,
    `INSERT INTO settings (name, value) VALUES ('records', 'made-up'), ('zone', 'America/New_York'), ('schema', '${SCHEMA}')`,
];
// Version 4 only adds tables, so nothing that is already there is touched. Making a table that exists
// fails, and then the whole step does nothing, so two requests at the same moment cannot both do it.
const MARKED = `INSERT INTO settings (name, value) VALUES ('schema', '${SCHEMA}') ON CONFLICT(name) DO UPDATE SET value = excluded.value`;
const added = (from) => [MARKED, ...records(ORDER.filter((t) => (TYPES[t].since ?? 1) > from))];
// From before that, it rebuilds the record tables from today's definitions and copies every row
// across. The history, the numbers and the settings are not touched. The first line can only succeed
// once, for the same reason.
export const upgrade = (from) => from >= 3 ? added(from) : [
  `INSERT INTO settings (name, value) VALUES ('schema', '${SCHEMA}')${from > 1 ? " ON CONFLICT(name) DO UPDATE SET value = excluded.value" : ""}`,
  ...typesAt(from).map((t) => `CREATE TABLE old_${TYPES[t].table} AS SELECT * FROM ${TYPES[t].table}`),
  ...typesAt(from).reverse().map((t) => `DROP TABLE ${TYPES[t].table}`),
  ...records(),
  ...typesAt(from).map((t) => `INSERT INTO ${TYPES[t].table} (${columns(t, from)}) SELECT ${columns(t, from)} FROM old_${TYPES[t].table}`),
  ...typesAt(from).map((t) => `DROP TABLE old_${TYPES[t].table}`),
  ...(from < 3 ? [KEPT] : []),
];
