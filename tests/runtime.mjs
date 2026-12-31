// Runs the built files on Cloudflare's own runtime, locally, with a real D1 database.
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
import { schema } from "../crm/src/schema.js";

// With RELEASE=1 every test runs on the packaged files in release/worker, exactly as sent
// to Cloudflare. Without it, the files are built from the source first.
const read = (dir) => Object.fromEntries(readdirSync(new URL(dir, import.meta.url)).map((f) => [f, readFileSync(new URL(dir + f, import.meta.url), "utf8")]));
const packaged = !!process.env.RELEASE;
export const files = packaged ? read("../release/worker/") : (await import("../scripts/build.mjs")).files;
export const previous = (v = "0.1.0") => { const all = read(`../release/previous-${v}/`); delete all["SHA256.txt"]; return all; };
export const shared = await import(packaged ? "../release/worker/shared.js" : "../crm/shared/all.js");
console.log(packaged ? "testing the packaged release" : "testing a fresh build");
const pack = (from) => Object.entries(from).map(([path, contents]) => ({ type: path.endsWith(".txt") ? "Text" : "ESModule", path, contents })).sort((a, b) => (b.path === "worker.js") - (a.path === "worker.js"));
export async function start({ key, port, extra = [], caller = true, empty, from = files } = {}) {
  const modules = pack(from);
  const base = { compatibilityDate: "2026-12-01", compatibilityFlags: ["global_fetch_strictly_public"] };
  const workers = [{ name: "jonah-crm", modules, routes: ["crm.example/*"], ...base, d1Databases: { DB: "crm" }, bindings: { NAME: "jonah-crm", ...(key && { OWNER_KEY: key }) } }];
  if (caller) workers.push({ name: "caller", ...base, modules: [{ type: "ESModule", path: "c.js", contents: `export default { async fetch(r, env) { const [t, a, c] = await r.json(); return Response.json(await env.CRM.call(t, a, c)); } }` }], serviceBindings: { CRM: { name: "jonah-crm", entrypoint: "CrmService" } } });
  const mf = new Miniflare(convertV4MiniflareOptions({ workers: [...workers, ...extra], ...(port && { port, https: true }) }));
  const db = await mf.getD1Database("DB", "jonah-crm");
  if (!empty) await db.batch(schema().map((s) => db.prepare(s)));
  return { mf, db };
}
