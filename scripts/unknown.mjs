// Lists names that are used and never defined or imported. Such a name only fails when its line runs.
import { readFileSync, readdirSync } from "node:fs";
import { parse } from "acorn";
import { analyze } from "eslint-scope";
const known = new Set("WeakMap console document window location history navigator localStorage crypto fetch URL URLSearchParams Request Response Headers FormData Blob TextEncoder TextDecoder setTimeout clearTimeout setInterval addEventListener scrollTo innerWidth Option MouseEvent Date Math JSON Object Array Map Set Number String Boolean RegExp Promise Error Intl Symbol Uint8Array globalThis Infinity NaN undefined parseInt parseFloat isNaN atob btoa structuredClone VERSION process".split(" "));
let bad = 0;
for (const dir of ["crm/shared", "crm/src", "crm/web"]) for (const f of readdirSync(new URL("../" + dir, import.meta.url)).filter((x) => x.endsWith(".js"))) {
  const tree = parse(readFileSync(new URL(`../${dir}/${f}`, import.meta.url), "utf8"), { ecmaVersion: 2024, sourceType: "module", ranges: true, locations: true });
  for (const r of analyze(tree, { ecmaVersion: 2024, sourceType: "module" }).globalScope.through) if (!known.has(r.identifier.name)) { bad++; console.log(`${dir}/${f}:${r.identifier.loc.start.line} ${r.identifier.name}`); }
}
console.log(bad ? `${bad} unknown names` : "Every name is defined."); process.exitCode = bad ? 1 : 0;
