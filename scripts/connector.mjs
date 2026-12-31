// Package the offline reference connector without contacting a cloud account.
import { build } from "esbuild";
import { mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const src = "jonahos-test/src/desk.html", dest = "jonahos-test/dist";
const desk = createHash("sha1").update(readFileSync(src)).digest("hex") + "-desk.html";
mkdirSync(dest, {recursive:true});
copyFileSync(src, dest + "/" + desk);
await build({
  entryPoints: ["jonahos-test/src/index.js"], outfile: dest + "/index.js",
  bundle:true, format:"esm", platform:"browser", conditions:["workerd","worker"],
  external:["node:*","cloudflare:*"],
  plugins:[{name:"local-desk", setup(b) {
    b.onResolve({filter:/desk\.html$/}, () => ({path:"./"+desk, external:true}));
  }}]
});
