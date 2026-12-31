// Builds the exact files that go to Cloudflare. Nothing in them is a record or a key.
import { build, transform } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { keepNames } from "./names.mjs";

const at = (p) => new URL("../" + p, import.meta.url).pathname, out = at("crm/dist/worker/");
const apart = { name: "shared-once", setup(b) {
  b.onResolve({ filter: /(^|\/)(model|rules|views|network|people|numbers|pending|budget|starter|prep-rules|prep|relations)\.js$/ }, () => ({ path: "./shared.js", external: true }));
  b.onResolve({ filter: /made-up\.js$/ }, (a) => (a.kind === "dynamic-import" ? { path: "./made-up.js", external: true } : undefined));
  b.onResolve({ filter: /\.txt$/ }, (a) => ({ path: a.path, external: true }));
} };
const base = { bundle: true, minify: true, format: "esm", target: "es2022", charset: "utf8", write: false, legalComments: "none" };
// The last release, so that unchanged code keeps its names and stays easy to compare.
const last = readdirSync(at("release")).filter((d) => d.startsWith("previous-")).sort((x, y) => x.localeCompare(y, "en", { numeric: true })).at(-1);
const same = (name, text) => (last && existsSync(at(`release/${last}/${name}`)) ? keepNames(text, readFileSync(at(`release/${last}/${name}`), "utf8")) : text);
const make = async (entry, more = {}) => (await build({ ...base, entryPoints: [at(entry)], plugins: [apart], ...more })).outputFiles[0].text.trimEnd();

const shared = same("shared.js", await make("crm/shared/all.js", { plugins: [] }));
const app = same("app.js.txt", await make("crm/web/live.js")), madeUp = same("made-up.js.txt", await make("crm/web/made-up.js"));
const style = (await transform(readFileSync(at("crm/web/style.css"), "utf8"), { loader: "css", minify: true, target: "chrome123", lineLimit: 220 })).code.trimEnd();
// The version covers every file, the server's own code included, because answers that were worked
// out once are only reused by the build that worked them out.
const BLANK = "0".repeat(12), bare = same("worker.js", await make("crm/src/worker.js", { external: ["cloudflare:workers"], define: { VERSION: JSON.stringify(BLANK) } }));
const version = createHash("sha256").update([shared, app, madeUp, style, bare].join("\0")).digest("hex").slice(0, 12), worker = bare.replaceAll(BLANK, version);
export const files = { "worker.js": worker, "shared.js": shared, "shared.js.txt": shared, "app.js.txt": app, "made-up.js.txt": madeUp, "style.css.txt": style };
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const [name, text] of Object.entries(files)) writeFileSync(out + name, text);
if (process.argv[1]?.endsWith("build.mjs")) {
  for (const [name, text] of Object.entries(files)) console.log(name.padEnd(16), String(Buffer.byteLength(text)).padStart(7), createHash("sha256").update(text).digest("hex").slice(0, 16));
  console.log("version", version, "to send once each", Buffer.byteLength([worker, shared, app, madeUp, style].join("")));
}
