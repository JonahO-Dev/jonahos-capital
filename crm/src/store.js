// The live database (Cloudflare D1). Each save is one all-or-nothing batch.
import { ORDER, PREP, SCHEMA, TYPES, columns, listed, numberOf, typeOf, typesAt } from "../shared/model.js";
import { keyOf } from "../shared/prep-rules.js";
import { Refusal, save } from "../shared/rules.js";
import { starter } from "../shared/starter.js";
import { schema, upgrade } from "./schema.js";

const table = (type) => TYPES[type].table;
const field = (type, name) => {
  if (!Object.hasOwn(TYPES[type].fields, name)) throw new Error("Unknown field " + name);
  return name;
};
const picks = (n) => Array.from({ length: n }, (_, i) => `value ->> ${i}`).join(", ");

// One statement writes any number of rows of one kind.
const put = (db, type, rows) => {
  const cols = columns(type);
  return db.prepare(`INSERT INTO ${table(type)} (${cols}) SELECT ${picks(cols.length)} FROM json_each(?) WHERE true
    ON CONFLICT(id) DO UPDATE SET ${cols.slice(1).map((c) => `${c} = excluded.${c}`).join(", ")}`).bind(JSON.stringify(rows.map((r) => (Array.isArray(r) ? r : cols.map((c) => r[c] ?? null)))));
};
const count = (db, pairs) => db.prepare("INSERT INTO counters (type, n) SELECT value ->> 0, value ->> 1 FROM json_each(?) WHERE true ON CONFLICT(type) DO UPDATE SET n = max(n, excluded.n)").bind(JSON.stringify(pairs));
const top = (rows) => {
  const most = {};
  for (const { type, id } of rows) most[type] = Math.max(most[type] ?? 0, numberOf(id));
  return Object.entries(most);
};

export const store = (db) => ({
  async done(request) {
    const c = await db.prepare("SELECT seq, summary, undone FROM changes WHERE request = ?").bind(request).first();
    return c && { ...c, rows: (await this.revisions(c.seq)).map((r) => ({ type: r.type, row: r.body })) };
  },
  change: (seq) => db.prepare("SELECT * FROM changes WHERE seq = ?").bind(+seq || 0).first(),
  revisions: async (seq) => (await db.prepare("SELECT type, id, version, body FROM revisions WHERE seq = ?").bind(seq).all()).results.map((r) => ({ ...r, body: JSON.parse(r.body) })),

  // Fetches everything a save mentions in one trip, then answers from memory.
  async reader(changes) {
    const want = {}, kept = new Map(), counts = {};
    const ask = (type, id) => typeof id === "string" && /^[A-Z]{1,2}\d{4,}$/.test(id) && (want[type] ??= new Set()).add(id);
    for (const c of changes) if (c && Object.hasOwn(TYPES, c.type)) {
      ask(c.type, c.id);
      for (const [k, v] of Object.entries(c.set ?? {})) if (TYPES[c.type].fields[k]?.as === "link") ask(TYPES[c.type].fields[k].to, v);
    }
    const types = Object.keys(want);
    const [n, ...found] = await db.batch([
      db.prepare("SELECT type, n FROM counters"),
      ...types.map((t) => db.prepare(`SELECT * FROM ${table(t)} WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify([...want[t]]))),
    ]);
    for (const c of n.results) counts[c.type] = c.n;
    types.forEach((t, i) => {
      for (const id of want[t]) kept.set(t + id, null);
      for (const r of found[i].results) kept.set(t + r.id, r);
    });
    return {
      async get(type, id) {
        if (!kept.has(type + id)) kept.set(type + id, await db.prepare(`SELECT * FROM ${table(type)} WHERE id = ?`).bind(id).first());
        return kept.get(type + id);
      },
      where: async (type, name, value, ever) => (await db.prepare(`SELECT * FROM ${table(type)} WHERE ${field(type, name)} = ?${ever ? "" : " AND archived = 0"}`).bind(value).all()).results,
      all: async (type) => (await db.prepare(`SELECT * FROM ${table(type)} WHERE archived = 0`).all()).results,
      nextId: async (type, code) => code + String((counts[type] = (counts[type] ?? 0) + 1)).padStart(4, "0"),
      version: async (type, id, version) => JSON.parse((await db.prepare("SELECT body FROM revisions WHERE type = ? AND id = ? AND version = ?").bind(type, id, version).first("body")) ?? "null"),
    };
  },

  async write(change, writes) {
    const by = {};
    for (const w of writes) (by[w.type] ??= []).push(w.row);
    const seq = "(SELECT seq FROM changes WHERE request = ?1)";
    try {
      const [first] = await db.batch([
        db.prepare("INSERT INTO changes (request, at, who, reason, summary, undoes) VALUES (?, ?, ?, ?, ?, ?)").bind(change.request, change.at, change.who, change.reason, change.summary, change.undoes),
        db.prepare(`INSERT INTO revisions (type, id, version, seq, body) SELECT value ->> 0, value ->> 1, value ->> 2, ${seq}, value ->> 3 FROM json_each(?2)`)
          .bind(change.request, JSON.stringify(writes.map((w) => [w.type, w.row.id, w.row.version, JSON.stringify(w.row)]))),
        ...ORDER.filter((t) => by[t]).map((t) => put(db, t, by[t])),
        count(db, top(writes.map((w) => ({ type: w.type, id: w.row.id })))),
        // Only a completed, explicitly loaded sample (with a loaded marker) stays resettable.
        // The mode change is part of the save, so failed commits leave the empty state alone.
        ...(change.who === "setup" ? [] : [protectManual(db)]),
        ...(change.undoes ? [db.prepare(`UPDATE changes SET undone = ${seq} WHERE seq = ?2`).bind(change.request, change.undoes)] : []),
      ]);
      return first.meta.last_row_id;
    } catch (e) {
      // Someone else saved the same request, record version or number first.
      if (/UNIQUE constraint failed: (changes|revisions|\w+\.id)/.test(e.message)) return 0;
      if (/UNIQUE constraint failed/.test(e.message)) throw new Refusal("duplicate", "That is already saved.");
      throw e;
    }
  },
});
export const commit = (db, ask) => save(store(db), ask);

// "loaded" is assigned only after finishing a restore. Starter questions are generated by setup.
const protectManual = (db) => db.prepare(`UPDATE settings SET value = 'real'
  WHERE name = 'records' AND value = 'made-up'
    AND NOT EXISTS (SELECT 1 FROM settings WHERE name IN ('loaded', 'restoring'))
    AND EXISTS (SELECT 1 FROM changes WHERE who <> 'setup')`);

// Made on his first sign-in, in one step, from the record definitions.
export async function prepare(db) {
  try {
    const now = await prepared(db);
    // Protect manual entries left behind by an earlier candidate on the next sign-in.
    if (now.records === "made-up" && !now.loaded && !now.restoring) {
      const result = await protectManual(db).run();
      if (result.meta.changes) return settings(db);
    }
    return now;
  } catch (e) {
    if (!/no such table: settings/.test(e.message)) throw e;
    await db.batch(schema().map((s) => db.prepare(s)));
    return settings(db);
  }
}
// A database made by an older version is brought up to date before anything reads or
// writes it. It is one all-or-nothing step, so it either finishes or changes nothing.
export async function prepared(db) {
  const now = await settings(db), from = +(now.schema ?? 1);
  if (from >= SCHEMA) return now;
  try {
    await db.batch(upgrade(from).map((s) => db.prepare(s)));
  } catch (e) {
    // Another request did it a moment earlier.
    const again = await settings(db);
    if (+(again.schema ?? 1) !== SCHEMA) throw e;
  }
  return settings(db);
}
export async function settings(db) {
  return Object.fromEntries((await db.prepare("SELECT name, value FROM settings").all()).results.map((r) => [r.name, r.value]));
}
export const revision = async (db) => (await db.prepare("SELECT max(seq) AS n FROM changes").first("n")) ?? 0;
// Changes with every save, with every restore even when the count is the same, and with every run
// of the Sheet or of the email script, so an open page also learns when each last worked. It also
// changes when he clears the list of what is new, so his other devices clear it too.
export const mark = async (db) => `"${await db.prepare("SELECT coalesce((SELECT value FROM settings WHERE name = 'loaded'), '') || '.' || coalesce(max(seq), 0) || '.' || coalesce((SELECT group_concat(CASE name WHEN 'seen' THEN value ELSE value ->> 'at' END, '+') FROM settings WHERE name IN ('sheet', 'mail', 'seen')), '') AS m FROM changes").first("m")}"`;
export const setTo = (db, name, value) => db.prepare("INSERT INTO settings (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value").bind(name, value);
export async function setting(db, wanted) {
  const allowed = { theme: /^[a-z]{3,12}$/, look: /^(auto|light|dark)$/, zone: /^[A-Za-z_]+(\/[A-Za-z_+-]+){0,2}$/, seen: /^\d{1,9}$/ };
  const list = Object.entries(wanted ?? {}).filter(([k, v]) => Object.hasOwn(allowed, k) && allowed[k].test(v));
  if (!list.length) throw new Refusal("value", "There is no setting to save.");
  await db.batch(list.map(([k, v]) => setTo(db, k, String(v))));
}

// The database writes the JSON itself, so a full load costs the server almost nothing.
// Each group holds up to 200 rows, which keeps it below the size limit of one value.
const packed = (type, cols, where = "") => `SELECT json_group_array(json_array(${cols})) AS j FROM ${table(type)}${where} GROUP BY substr(id, ${TYPES[type].code.length + 1}) / ${TYPES[type].lazy ? 40 : 200}`;
const join = (r) => "[" + r.results.map((x) => x.j.slice(1, -1)).filter(Boolean).join(",") + "]";
// The website leaves out the old wording behind each record until he opens it. A backup has it all.
const SHOWN = "SELECT json_group_object(name, value) AS j FROM settings WHERE name NOT LIKE '%key'";
// What was saved without him since he last cleared the list: by the email script or an assistant.
// Questions are left out, because they have a page of their own. After two weeks it is old news.
const NEWS = "SELECT json_group_array(json_array(seq, at, who, reason, summary, json(ids))) AS j FROM (SELECT c.seq, c.at, c.who, c.reason, c.summary, (SELECT json_group_array(id) FROM revisions r WHERE r.seq = c.seq) AS ids FROM changes c WHERE c.seq > coalesce((SELECT CAST(value AS INTEGER) FROM settings WHERE name = 'seen'), 0) AND c.at > ? AND c.who IN ('mail', 'claude', 'chatgpt', 'gemini') AND c.undone IS NULL AND c.undoes IS NULL AND EXISTS (SELECT 1 FROM revisions r WHERE r.seq = c.seq AND r.type <> 'question') ORDER BY c.seq DESC LIMIT 60)";
const news = (db) => db.prepare(NEWS).bind(new Date(Date.now() - 14 * 864e5).toISOString());
export async function everything(db, v, whole) {
  const types = typesAt(v).filter((t) => whole || !(TYPES[t].lazy || TYPES[t].set));
  const [rev, set, fresh, ...all] = await db.batch([db.prepare("SELECT max(seq) AS n FROM changes"), db.prepare(SHOWN), news(db), ...types.map((t) => db.prepare(packed(t, columns(t, v))))]);
  return `{"rev":${rev.results[0].n ?? 0},"settings":${set.results[0].j},"news":${fresh.results[0]?.j ?? "[]"},"tables":{${types.map((t, i) => `"${t}":${join(all[i])}`).join(",")}}}`;
}
// Interview preparation, for the page that shows it. Long wording stays behind until it is opened.
export async function preparation(db) {
  await stock(db);
  const [rev, ...all] = await db.batch([db.prepare("SELECT max(seq) AS n FROM changes"), ...PREP.map((t) => db.prepare(packed(t, listed(t))))]);
  return `{"rev":${rev.results[0].n ?? 0},"tables":{${PREP.map((t, i) => `"${t}":${join(all[i])}`).join(",")}}}`;
}
// One record in full, with the answers and marks that belong to it.
export async function details(db, id) {
  const type = typeOf(id), on = { drill: "drill", session: "session", round: "round" }[type]; if (!PREP.includes(type)) throw new Refusal("type", "Unknown kind of record.");
  const got = await chosen(db, [[type, "id = ?", id], ...(on ? [["answer", `${on} = ? ORDER BY day DESC LIMIT 60`, id], ["review", `answer IN (SELECT id FROM answers WHERE ${on} = ?)`, id], ...(on === "drill" ? [] : [["review", `${on} = ?`, id]])] : [])]);
  return { rows: Object.entries(got).flatMap(([t, list]) => list.map((r) => [t, r])) };
}
// The topics and the starter questions go in once, the first time preparation is used. They are saved
// like anything else, so they have a history. Everything is checked against one reading of the lists.
const STOCK = "1";
export async function stock(db, set) {
  if ((set ?? (await settings(db))).starter === STOCK) return;
  const have = await some(db, ["topic", "drill"]), changes = starter(have, keyOf);
  if (changes.length) await save(within(db, { ...have, answer: [] }, Object.fromEntries((await db.prepare("SELECT type, n FROM counters").all()).results.map((c) => [c.type, c.n]))), { request: `starter-${STOCK}-${changes.length}`, who: "setup", setup: true, day: new Date().toISOString().slice(0, 10), changes, summary: "Added the interview topics and the starter questions" });
  await setTo(db, "starter", STOCK).run();
}
// Records that were read once, checked against in memory, and written to the live database. The
// database still refuses a save that would overwrite something newer.
export function within(db, tables, counts) {
  const rows = Object.fromEntries(Object.entries(tables).map(([t, l]) => [t, new Map(l.map((r) => [r.id, r]))])), real = store(db);
  return {
    rows, done: (request) => (/^(sheet-new-|starter-)/.test(request) ? real.done(request) : null),
    reader: async () => {
      const next = { ...counts };
      return {
        get: async (t, id) => rows[t]?.get(id) ?? null, where: async (t, f, v, ever) => [...rows[t].values()].filter((r) => r[f] === v && (ever || !r.archived)),
        all: async (t) => [...rows[t].values()].filter((r) => !r.archived), nextId: async (t, code) => code + String((next[t] = (next[t] ?? 0) + 1)).padStart(4, "0"), version: async () => null,
      };
    },
    write: async (change, writes) => {
      const seq = await real.write(change, writes);
      if (seq) for (const { type, row } of writes) { rows[type].set(row.id, row); counts[type] = Math.max(counts[type] ?? 0, numberOf(row.id)); }
      return seq;
    },
  };
}
// Only what was saved after a change number. Too much to send this way means a full load instead.
export async function since(db, seq, prep) {
  const lazy = ORDER.filter((t) => TYPES[t].lazy || (!prep && TYPES[t].set)).map((t) => `'${t}'`), late = `FROM revisions r WHERE seq > ?1 AND type NOT IN (${lazy}) AND version = (SELECT max(version) FROM revisions x WHERE x.type = r.type AND x.id = r.id)`;
  const [size, set] = await db.batch([db.prepare(`SELECT count(*) AS n, total(length(body)) AS size ${late}`).bind(seq), db.prepare(SHOWN)]), { n, size: bytes } = size.results[0];
  if (n > 400 || bytes > 1e6) return null;
  const got = await db.prepare(`SELECT (SELECT max(seq) FROM changes) AS rev, (SELECT json_group_array(json_array(type, json(body))) ${late}) AS j`).bind(seq).first();
  // The list of what is new only travels when something is. Clearing it is in the settings.
  const fresh = got.rev > seq ? `"news":${(await news(db).first("j")) ?? "[]"},` : "";
  return `{"rev":${got.rev},"settings":${set.results[0].j},${fresh}"rows":${got.j}}`;
}
export const proofs = async (db, by, id) => {
  if (!["person", "firm", "role", "ref"].includes(by)) throw new Refusal("value", "Choose a record.");
  return (await db.prepare(`SELECT ref, kind, label, day, body, url FROM proofs WHERE ${by} = ? AND archived = 0 ORDER BY day IS NULL, day DESC, ref LIMIT 60`).bind(id).all()).results;
};
// Steps he took back, by role. An assistant that reads the same email later must not save them again.
export const removed = async (db, role, stage) => (await db.prepare("SELECT s.* FROM stages s JOIN applications a ON a.id = s.application WHERE a.role = ? AND s.stage = ? AND s.archived = 1").bind(role, stage).all()).results;
export const archivedRoles = async (db, firm) => (await db.prepare("SELECT name, office FROM roles WHERE firm = ? AND archived = 1").bind(firm).all()).results;
// Whole tables as records. "light" leaves out long wording that no calculation reads, and "ever"
// adds what was archived. The database packs the values, so unpacking them stays quick.
const HEAVY = ["source", "note", "origin_note", "verify", "updated_at", "url", "plan", "why", "body", "notes", "offices", "groups", "connection", "remember", "subject", "hook"];
// Light rows are only ever read, never saved back. They keep their values in the list the database
// sent and look each one up by its place, which takes a fraction of the time full records do.
const shapes = new Map();
const shape = (type, names) => {
  if (!shapes.has(type)) { const Row = function (list) { this.list = list; }; names.forEach((n, i) => Object.defineProperty(Row.prototype, n, { get() { return this.list[i]; } })); shapes.set(type, Row); }
  return shapes.get(type);
};
// "only" narrows a kind to the rows that fit a condition, where ?1 is the list "at".
export async function some(db, types, { light, ever, only = {}, at } = {}) {
  const cols = types.map((t) => columns(t).filter((c) => !light || !(HEAVY.includes(c) || TYPES[t].fields[c]?.slow)));
  const all = await db.batch(types.map((t, i) => { const q = db.prepare(packed(t, cols[i], (ever ? "" : " WHERE archived = 0") + (only[t] ? ` AND (${only[t]})` : ""))); return only[t]?.includes("?1") ? q.bind(at) : q; }));
  return Object.fromEntries(types.map((t, i) => { const names = cols[i], n = names.length, list = JSON.parse(join(all[i])), Row = light && shape(t, names); return [t, light ? list.map((r) => new Row(r)) : list.map((r) => { const o = {}; for (let k = 0; k < n; k++) o[names[k]] = r[k]; return o; })]; }));
}
// Everything that bears on some firms: the roles there and what happened to each. For a firm's own
// page also who could open a door, which takes in introductions, earlier jobs and shared groups.
const AT = "(SELECT value FROM json_each(?1))", ROLES = `(SELECT id FROM roles WHERE firm IN ${AT})`, APPS = `(SELECT id FROM applications WHERE role IN ${ROLES})`, GROUP = "kind IN ('club', 'program')";
const NEAR = {
  role: `firm IN ${AT}`, role_date: `role IN ${ROLES}`, application: `role IN ${ROLES}`, stage: `application IN ${APPS}`,
  tie: `${GROUP} AND name IN (SELECT name FROM ties WHERE ${GROUP} AND person IN (SELECT id FROM people WHERE firm IN ${AT}))`,
};
NEAR.person = `firm IN ${AT} OR id IN (SELECT giver FROM intros) OR id IN (SELECT other FROM intros) OR id IN (SELECT person FROM jobs) OR id IN (SELECT person FROM ties WHERE ${NEAR.tie})`;
export const near = (db, types, firms) => some(db, types, { light: true, only: NEAR, at: JSON.stringify(firms) });
// What the practice list is worked out from. The database keeps the last five answers to each question,
// picks the mark that counts for each, and leaves out mistakes that are settled. So the work stays
// about the same size however many years of practice are saved.
const OPEN = "SELECT id FROM mistakes WHERE state = 'open' AND archived = 0";
const PRACTICE = {
  topic: [["id", "key", "name", "kind", "parent"]], process: [["id", "application", "track", "next", "format", "version"]],
  drill: [["id", "kind", "topic", "also", "level", "minutes", "firm", "tracks", "variant", "state", "due_day", "origin"], "state = 'active'"],
  session: [["id", "kind", "format", "state", "day", "application", "minutes"]], round: [["id", "stage", "application", "meeting", "record"]],
  mistake: [["id", "what", "kind", "also", "topic", "drill", "round", "severity", "basis", "day", "next", "state", "version"], "state = 'open'"], slip: [["id", "mistake", "answer"], `mistake IN (${OPEN})`],
  story: [["id", "name", "place", "state"]], story_topic: [["id", "story", "topic", "fit"]], assignment: [["id", "name", "kind", "state", "due_day", "done_day", "snooze_day", "about", "minutes", "why", "topic", "drill", "mistake", "application"], "(state = 'open' OR about IS NOT NULL)"],
};
const ANSWER = ["id", "drill", "round", "session", "day", "turn", "wording", "result", "help", "confidence", "seconds", "story"], RECENT = "row_number() OVER (PARTITION BY drill ORDER BY day DESC, length(id) DESC, id DESC) AS place";
const MARK = "json((SELECT json_array(r.score, r.grader) FROM reviews r WHERE r.answer = a.id AND r.stands = 'yes' AND r.score IS NOT NULL AND r.archived = 0 ORDER BY CASE r.grader WHEN 'interviewer' THEN 3 WHEN 'coach' THEN 2 ELSE 1 END DESC, r.day DESC, length(r.id) DESC, r.id DESC LIMIT 1))";
export async function practising(db) {
  const types = Object.keys(PRACTICE), all = await db.batch([
    ...types.map((t) => db.prepare(packed(t, PRACTICE[t][0], ` WHERE archived = 0${PRACTICE[t][1] ? ` AND ${PRACTICE[t][1]}` : ""}`))),
    db.prepare(`SELECT json_group_array(json_array(${ANSWER}, ${MARK})) AS j FROM (SELECT *, ${RECENT} FROM answers WHERE archived = 0) a WHERE place <= 5 OR round IS NOT NULL OR id IN (SELECT answer FROM slips WHERE mistake IN (${OPEN}) AND archived = 0) GROUP BY substr(id, 3) / 200`),
  ]);
  const rows = Object.fromEntries(types.map((t, i) => { const names = PRACTICE[t][0], Row = shape("practice " + t, names); return [t, JSON.parse(join(all[i])).map((r) => new Row(r))]; }));
  rows.answer = JSON.parse(join(all.at(-1))).map((r) => { const o = { mark: r.at(-1)?.[0] ?? null, marked_by: r.at(-1)?.[1] ?? null }; ANSWER.forEach((k, i) => { o[k] = r[i]; }); return o; });
  return { ...rows, review: [], casework: [], fact: [] };
}
// Which firms use these requisition numbers.
export const coded = async (db) => (await db.prepare("SELECT firm, requisition FROM roles WHERE requisition IS NOT NULL AND archived = 0").all()).results;
// The step an email was saved as, even if he has taken it back since.
export const byMail = async (db, key) => (await db.prepare("SELECT * FROM stages WHERE mail = ?").bind(key).all()).results;
// A few chosen rows of several kinds in one trip. Each entry is [kind, condition, value].
export async function chosen(db, list) {
  const got = await db.batch(list.map(([t, where, v]) => db.prepare(`SELECT * FROM ${table(t)} WHERE archived = 0 AND ${where}`).bind(v))), out = {};
  list.forEach(([t], i) => { const have = new Set((out[t] ??= []).map((r) => r.id)); for (const r of got[i].results) if (!have.has(r.id)) out[t].push(r); });
  return out;
}
// Worked out once for each change and day, then read as one row.
export async function kept(db, name, stamp, make) {
  const had = await db.prepare("SELECT body FROM kept WHERE name = ? AND stamp = ?").bind(name, stamp).first("body");
  if (had) return JSON.parse(had);
  const made = await make();
  await db.prepare("INSERT INTO kept (name, stamp, body) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET stamp = excluded.stamp, body = excluded.body").bind(name, stamp, JSON.stringify(made)).run();
  return made;
}

// What the email script saved since a day, without what only asks him something.
export const fromMail = async (db, day) => (await db.prepare("SELECT seq, reason, summary FROM changes c WHERE who = 'mail' AND at >= ? AND undone IS NULL AND undoes IS NULL AND EXISTS (SELECT 1 FROM revisions r WHERE r.seq = c.seq AND r.type <> 'question') ORDER BY seq DESC LIMIT 12").bind(day).all()).results;
export const recent = async (db, before) => (await db.prepare("SELECT seq, at, who, reason, summary, undoes, undone FROM changes WHERE seq < ? ORDER BY seq DESC LIMIT 60").bind(+before || 1e12).all()).results;
export async function history(db, type, id) {
  if (!Object.hasOwn(TYPES, type)) throw new Refusal("type", "Unknown kind of record.");
  const { results } = await db.prepare("SELECT r.version, r.body, c.seq, c.at, c.who, c.reason, c.summary, c.undone FROM revisions r JOIN changes c ON c.seq = r.seq WHERE r.type = ? AND r.id = ? ORDER BY r.version DESC LIMIT 100").bind(type, id).all();
  return results.map((r) => ({ ...r, body: JSON.parse(r.body) }));
}

// Backup and restore move the whole history in pages. A restore that stops halfway
// leaves the site locked to restoring, never quietly half full.
const LOG = ["seq", "request", "at", "who", "reason", "summary", "undoes", "undone"], REV = ["type", "id", "version", "seq", "body"];
export async function backup(db, part, after, v) {
  if (part === "changes") {
    const { results } = await db.prepare(`SELECT max(seq) AS last, json_group_array(json_array(${LOG})) AS j FROM (SELECT * FROM changes WHERE seq > ? ORDER BY seq LIMIT 1000)`).bind(+after || 0).all();
    return `{"next":${results[0].last ?? null},"rows":${results[0].j}}`;
  }
  if (part === "revisions") {
    // Bringing in old records is one change with thousands of versions, so pages follow the
    // records, not the changes. Small groups keep each value under the database's size limit.
    const [type = "", id = "", version = 0] = String(after || "").split(".");
    const { results } = await db.prepare(`SELECT json_group_array(json_array(${REV})) AS j FROM (SELECT *, row_number() OVER (ORDER BY type, id, version) AS place FROM (SELECT * FROM revisions WHERE (type, id, version) > (?1, ?2, ?3) ORDER BY type, id, version LIMIT 600)) GROUP BY (place - 1) / 30 ORDER BY min(place)`).bind(type, id, +version).all();
    if (!results.length) return `{"next":null,"rows":[]}`;
    const [t, i, v2] = JSON.parse(results.at(-1).j).at(-1);
    return `{"next":${JSON.stringify([t, i, v2].join("."))},"rows":${join({ results })}}`;
  }
  return everything(db, v, true);
}
// Made-up records may be replaced at any time. Real ones only go into a copy that is empty, and
// nothing on the website can erase them. "restoring" is also set by a restore that stopped.
export async function restore(db, { step, type, rows, made_up }) {
  const now = await prepared(db);
  if (step === "begin") {
    // The topics and starter questions that the site added by itself do not count as his records.
    const blank = !(await db.prepare("SELECT 1 AS n FROM changes WHERE who <> 'setup' LIMIT 1").first("n")) || (now.restoring === "yes" && now.records === "real");
    if ((now.records !== "made-up" || (!now.loaded && !now.restoring)) && !blank) throw new Refusal("real", "Real records cannot be replaced from the website.");
    if (made_up !== true && !blank) throw new Refusal("file", "Only a backup of made-up records can be restored here.");
    // Abort the atomic reset if an ordinary save won the race after the blank check.
    // In that case the existing records primary key deliberately prevents this insert.
    const guard = db.prepare(`INSERT INTO settings (name, value)
      SELECT 'records', 'real' WHERE EXISTS (SELECT 1 FROM changes WHERE who <> 'setup')`);
    try {
      await db.batch([db.prepare("PRAGMA defer_foreign_keys = on"), ...(blank && !now.restoring ? [guard] : []), setTo(db, "restoring", "yes"), setTo(db, "records", made_up === true ? "made-up" : "real"), ...["revisions", "changes", ...[...ORDER].reverse().map(table), "counters", "kept"].map((t) => db.prepare(`DELETE FROM ${t}`)), db.prepare("DELETE FROM sqlite_sequence WHERE name = 'changes'"), db.prepare("DELETE FROM settings WHERE name IN ('seen', 'starter')")]);
    } catch (e) {
      if (/UNIQUE constraint failed: settings.name/.test(e.message)) throw new Refusal("real", "Records changed. Reload before restoring.");
      throw e;
    }
    return {};
  }
  if (now.restoring !== "yes") throw new Refusal("restore", "Start the restore again.");
  if (step === "rows") {
    if (!Array.isArray(rows) || rows.length > 500) throw new Refusal("many", "Send fewer records at once.");
    const list = JSON.stringify(rows);
    if (type === "changes" || type === "revisions") {
      const cols = type === "changes" ? LOG.slice(0, 7) : REV;
      await db.prepare(`INSERT INTO ${type} (${cols}) SELECT ${picks(cols.length)} FROM json_each(?)`).bind(list).run();
    } else if (ORDER.includes(type)) await db.batch([db.prepare("PRAGMA defer_foreign_keys = on"), put(db, type, rows), count(db, top(rows.map((r) => ({ type, id: r[0] }))))]);
    else throw new Refusal("type", "Unknown kind of record.");
    return {};
  }
  if (step === "finish") {
    const lost = await db.batch(ORDER.map((t) => db.prepare(`SELECT count(*) AS n FROM ${table(t)} x WHERE NOT EXISTS (SELECT 1 FROM revisions r WHERE r.type = '${t}' AND r.id = x.id AND r.version = x.version)`)));
    const n = lost.reduce((sum, r) => sum + r.results[0].n, 0);
    if (n) throw new Refusal("file", `The backup is missing the history of ${n} records.`);
    await db.batch([db.prepare("UPDATE changes SET undone = (SELECT u.seq FROM changes u WHERE u.undoes = changes.seq) WHERE seq IN (SELECT undoes FROM changes)"), db.prepare("DELETE FROM settings WHERE name = 'restoring'"), setTo(db, "loaded", crypto.randomUUID())]);
    return { rev: await revision(db) };
  }
  throw new Refusal("step", "Unknown restore step.");
}
