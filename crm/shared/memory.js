// The same rules over plain arrays. It runs the preview, builds the made-up records
// and lets the tests compare against the real database.
import { ORDER, SCHEMA, columns, current, numberOf } from "./model.js";
import { save } from "./rules.js";

export function memory(file) {
  const rows = Object.fromEntries(ORDER.map((t) => [t, new Map()]));
  const old = new Map(), log = [], counts = {};
  const keep = (seq, type, row) => {
    rows[type].set(row.id, row);
    old.set([type, row.id, row.version].join(), { type, id: row.id, version: row.version, seq, body: row });
    counts[type] = Math.max(counts[type] ?? 0, numberOf(row.id));
  };
  if (file) {
    file = current(file);
    for (const t of ORDER) for (const list of file.tables[t] ?? []) keep(1, t, Object.fromEntries(columns(t).map((c, i) => [c, list[i]])));
    old.clear();
    for (const [type, id, version, seq, body] of file.revisions) old.set([type, id, version].join(), { type, id, version, seq, body: JSON.parse(body) });
    for (const c of file.changes) log.push({ ...c });
  }
  const result = (c) => c && { seq: c.seq, summary: c.summary, undone: c.undone, rows: [...old.values()].filter((r) => r.seq === c.seq).map((r) => ({ type: r.type, row: r.body })) };
  const store = {
    done: async (request) => result(log.find((c) => c.request === request)),
    change: async (seq) => log.find((c) => c.seq === seq),
    revisions: async (seq) => [...old.values()].filter((r) => r.seq === seq),
    reader: async () => {
      const taken = {};
      return {
        get: async (type, id) => rows[type].get(id) ?? null,
        where: async (type, field, value, ever) => [...rows[type].values()].filter((r) => r[field] === value && (ever || !r.archived)),
        all: async (type) => [...rows[type].values()].filter((r) => !r.archived),
        nextId: async (type, code) => code + String((taken[type] = (taken[type] ?? counts[type] ?? 0) + 1)).padStart(4, "0"),
        version: async (type, id, version) => old.get([type, id, version].join())?.body ?? null,
      };
    },
    write: async (change, writes) => {
      if (writes.some((w) => old.has([w.type, w.row.id, w.row.version].join()))) return 0;
      const seq = log.length + 1;
      log.push({ seq, ...change, undone: null });
      if (change.undoes) log.find((c) => c.seq === change.undoes).undone = seq;
      for (const w of writes) keep(seq, w.type, w.row);
      return seq;
    },
  };
  return {
    save: (ask) => save(store, ask),
    log,
    rows: () => Object.fromEntries(ORDER.map((t) => [t, [...rows[t].values()]])),
    // Which records one change touched.
    touched: (seq) => [...old.values()].filter((r) => r.seq === seq),
    history: (type, id) => [...old.values()].filter((r) => r.type === type && r.id === id).sort((a, b) => b.version - a.version).map((r) => ({ ...log.find((c) => c.seq === r.seq), version: r.version, body: r.body })),
    // The same file the website downloads as a backup.
    file: (extra) => ({
      app: "high-finance-crm", format: SCHEMA, ...extra,
      tables: Object.fromEntries(ORDER.map((t) => [t, [...rows[t].values()].map((r) => columns(t).map((c) => r[c] ?? null))])),
      changes: log.map((c) => ({ ...c })),
      revisions: [...old.values()].map((r) => [r.type, r.id, r.version, r.seq, JSON.stringify(r.body)]),
    }),
  };
}
