import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { readFileSync } from "node:fs";
export async function start(secret) {
  const js = await build({
    entryPoints: ["src/index.js"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    conditions: ["workerd", "worker"],
    external: ["node:*", "cloudflare:*"],
    loader: { ".html": "text" },
  });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          name: "test",
          modules: [
            {
              type: "ESModule",
              path: "index.js",
              contents: js.outputFiles[0].text,
            },
          ],
          compatibilityDate: "2026-12-01",
          compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
          d1Databases: ["DB"],
          kvNamespaces: ["OAUTH_KV"],
          bindings: { OWNER_KEY: secret },
        },
      ],
    }),
  );
  const db = await mf.getD1Database("DB");
  for (const sql of readFileSync("migrations/0001_memory.sql", "utf8").split(
    ";",
  ))
    if (sql.trim()) await db.prepare(sql).run();
  return mf;
}
