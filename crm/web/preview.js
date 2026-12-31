// The same screens over made-up records held in the page. Nothing is sent anywhere.
import { memory } from "../shared/memory.js";
import { localDay } from "../shared/views.js";
import { run } from "./app.js";
import { madeUp } from "./made-up.js";

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, hot = globalThis.claude?.hot;
// When a newer preview is published while this one is open, what he tried out carries over.
const kept = hot?.ready ? await new Promise((done) => hot.ready(done)) : hot?.data;
let m, saved = ["navy", "auto"];
try { m = kept?.file ? memory(kept.file) : null; } catch {}
m ??= await madeUp(localDay(new Date(), zone));
hot?.snapshot?.(() => ({ file: m.file() }));
try { saved = JSON.parse(localStorage.getItem("look")) ?? saved; } catch {}
const settings = { records: "made-up", theme: saved[0], look: saved[1], zone };
// What was saved without him, as the private site works it out.
const news = () => m.log.filter((c) => c.seq > (+settings.seen || 0) && ["mail", "claude", "chatgpt", "gemini"].includes(c.who) && !c.undone && !c.undoes && Date.now() - Date.parse(c.at) < 14 * 864e5).sort((a, b) => b.seq - a.seq).map((c) => [c, m.touched(c.seq)]).filter(([, rows]) => rows.some((r) => r.type !== "question")).slice(0, 60).map(([c, rows]) => [c.seq, c.at, c.who, c.reason, c.summary, rows.map((r) => r.id)]);
await run({
  load: async (rev) => (rev === m.log.length ? null : { rev: m.log.length, settings, news: news(), tables: m.rows() }),
  prep: async () => ({ tables: m.rows() }),
  details: async () => ({ rows: [] }),
  save: (ask) => m.save({ ...ask, who: "website", owner: true }),
  changes: async (before) => m.log.filter((c) => c.seq < (before || Infinity)).sort((a, b) => b.seq - a.seq).slice(0, 60),
  history: async (type, id) => m.history(type, id),
  proofs: async (by, id) => m.rows().proof.filter((r) => r[by] === id && !r.archived),
  settings: async (set) => Object.assign(settings, set),
}, document.getElementById("app"), true);
