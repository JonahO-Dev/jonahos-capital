// The Google Sheet's own door.
// The Sheet's script calls this every 15 minutes with what changed there, and gets back what
// changed here. Sending the same thing twice changes nothing the second time.
import { SCHEMA, SEEN } from "../shared/model.js";
import { Refusal, save } from "../shared/rules.js";
import { book, localDay } from "../shared/views.js";
import { TABS, adds, aged, cells, edits, later, layout, removal, touched, waiting } from "../shared/sync.js";
import { backup, prepared, revision, setTo, some, within } from "./store.js";

const PAGE = 250, MOST = 20;
// "ticket" numbers each save. The practice run at start-up brings its own, because nothing random is
// allowed at that moment.
export async function sheet(db, ask, ticket = () => crypto.randomUUID()) {
  const set = await prepared(db), rev = await revision(db), today = localDay(new Date(), set.zone), now = { rev, loaded: set.loaded ?? "", today };
  if (set.restoring) throw new Refusal("restore", "A restore is in progress on the website.");
  if (ask.step === "backup") return backup(db, ask.part, ask.after, SCHEMA);
  const list = (k) => (Array.isArray(ask[k]) ? ask[k] : []), sent = list("edits").length + list("adds").length + list("gone").length;
  if (sent > MOST) throw new Refusal("many", `Send at most ${MOST} rows at once.`);
  const done = async (more) => {
    if (ask.last) await setTo(db, "sheet", JSON.stringify({ at: new Date().toISOString(), rev, problems: Math.min(999, (+ask.problems || 0) + (more.problems?.length ?? 0)) })).run();
    return { ...now, ...more };
  };
  if (ask.step === "sync" && !sent && ask.rev === rev && ask.loaded === now.loaded && ask.today === today) return done({ rows: [], removed: [], problems: [] });
  if (ask.step === "sync" && ask.loaded !== now.loaded) return done({ refill: true });
  const tables = await some(db, SEEN, { ever: true }), live = () => book(Object.fromEntries(Object.entries(kit.rows).map(([t, m]) => [t, [...m.values()].filter((r) => !r.archived)])), set.zone);
  const counts = Object.fromEntries((await db.prepare("SELECT type, n FROM counters").all()).results.map((c) => [c.type, c.n])), kit = within(db, tables, counts);
  let b = live();
  if (ask.step === "layout") return { ...now, records: set.records, tabs: layout(b) };
  if (ask.step === "fill") {
    if (!Object.hasOwn(TABS, ask.tab)) throw new Refusal("value", "Unknown tab.");
    const all = b.all(TABS[ask.tab].type).filter((r) => r.id > (ask.after ?? "")).sort((x, y) => (x.id < y.id ? -1 : 1)), page = all.slice(0, PAGE);
    return { ...now, rows: page.map((r) => ({ tab: ask.tab, id: r.id, cells: cells(b, ask.tab, r, today) })), next: all.length > PAGE ? page.at(-1).id : null };
  }
  if (ask.step === "waiting") return { ...now, waiting: waiting(b, today) };
  if (ask.step !== "sync") throw new Refusal("step", "Unknown step.");

  const problems = [], changed = [], keyed = {}, back = [];
  const one = async (where, request, make) => {
    try {
      const made = make();
      if (!made.length) return null;
      const r = await save(kit, { request, changes: made, who: "sheet", day: today });
      if (r.seq) changed.push(...r.rows);
      if (r.rows.length && !r.repeated) b = live();
      return r;
    } catch (e) {
      if (!e.cell && !(e instanceof Refusal)) throw e;
      // "keep" tells the Sheet to leave what he typed where it is, so nothing he wrote is lost.
      problems.push({ ...where, keep: true, say: e.code === "busy" ? "Something else was saving at that moment. This row is tried again at the next sync." : e.message });
      return null;
    }
  };
  for (const { tab, id, set: cellsNow } of list("edits")) {
    const row = Object.hasOwn(TABS, tab) && b.get(TABS[tab].type, id);
    if (!row) { problems.push({ tab, id, say: `This record was archived on the website, so these edits were not saved: ${Object.entries(cellsNow ?? {}).map(([h, v]) => `${h}: ${String(v?.[1] ?? "").slice(0, 200)}`).join("; ")}` }); continue; }
    const clashes = [];
    await one({ tab, id }, ticket(), () => { const e = edits(b, tab, row, cellsNow, today); clashes.push(...e.clash); return e.changes; });
    if (clashes.length && !problems.some((p) => p.id === id && p.keep)) problems.push({ tab, id, say: `${clashes.map((c) => c.h).join(" and ")} also changed on the website. The CRM kept its own version, and yours waits under Questions.` });
    back.push({ type: TABS[tab].type, row });
  }
  for (const { tab, key, row } of list("adds")) {
    if (!Object.hasOwn(TABS, tab) || !/^new-[a-z0-9]{8,40}$/.test(key ?? "")) continue;
    const r = await one({ tab, key }, "sheet-" + key, () => adds(b, tab, row ?? {}, today)), made = r?.rows.find((x) => x.type === TABS[tab].type)?.row;
    if (!made) continue;
    keyed[made.id] = key;
    const kept = r.repeated && b.get(TABS[tab].type, made.id);
    if (kept) { await one({ tab, key }, ticket(), () => edits(b, tab, kept, later(b, tab, kept, row ?? {}, today), today).changes); back.push({ type: TABS[tab].type, row: kept }); }
  }
  for (const { tab, id } of list("gone")) {
    const row = Object.hasOwn(TABS, tab) && b.get(TABS[tab].type, id);
    if (row && !(await one({ tab, id, back: true }, ticket(), () => removal(b, tab, row)))) back.push({ type: TABS[tab].type, row });
  }
  const late = Number.isInteger(ask.rev) ? (await db.prepare("SELECT DISTINCT type, id FROM revisions WHERE seq > ? AND seq <= ? AND type <> 'proof' LIMIT 401").bind(ask.rev, rev).all()).results : [];
  if (late.length > 400) return done({ refill: true, problems });
  if (ask.today && ask.today !== today) back.push(...aged(b, ask.today, today));
  const every = [...late.map((x) => ({ type: x.type, row: kit.rows[x.type]?.get(x.id) })).filter((x) => x.row), ...changed, ...back];
  const rows = new Map(touched(b, every).map((x) => [x.id, x]));
  for (const x of back) { const tab = Object.keys(TABS).find((t) => TABS[t].type === x.type), row = b.get(x.type, x.row.id); if (row) rows.set(row.id, { tab, id: row.id, row }); }
  const out = [...rows.values()].map((x) => ({ tab: x.tab, id: x.id, ...(keyed[x.id] && { key: keyed[x.id] }), cells: cells(b, x.tab, x.row, today) }));
  const removed = [...new Map(every.map((x) => [x.row.id, x])).values()].filter((x) => kit.rows[x.type].get(x.row.id)?.archived).map((x) => ({ tab: Object.keys(TABS).find((t) => TABS[t].type === x.type), id: x.row.id })).filter((x) => x.tab);
  // The number from before this run is returned on purpose. Anything saved while it ran is then
  // picked up next time, and rows it already has are simply seen to match.
  return done({ rows: out, removed, problems });
}
