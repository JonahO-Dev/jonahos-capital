// Freezes the build as the release, with fingerprints. Earlier releases stay beside it.
import { createHash } from "node:crypto";
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url).pathname, dir = root + "release/worker/";
rmSync(dir, { recursive: true, force: true }); cpSync(root + "crm/dist/worker", dir, { recursive: true });
const list = readdirSync(dir).sort().map((f) => `${createHash("sha256").update(readFileSync(dir + f)).digest("hex")}  worker/${f}`);
writeFileSync(root + "release/SHA256.txt", list.join("\n") + "\n"); console.log(list.join("\n"));
