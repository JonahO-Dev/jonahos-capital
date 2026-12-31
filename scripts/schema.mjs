// Writes the database out twice from the record definitions: as SQL, and as a page people can read.
import { mkdirSync, writeFileSync } from "node:fs";
import { schema } from "../crm/src/schema.js";
import { ORDER, SCHEMA, TYPES, say } from "../crm/shared/model.js";
const list = schema(), at = (p) => new URL("../" + p, import.meta.url);
writeFileSync(at("crm/migrations/0001_start.sql"), "-- Made by scripts/schema.mjs from crm/shared/model.js. The site runs the same statements itself.\n\n" + list.map((s) => s + ";").join("\n") + "\n");
const kind = (f, type) => ({ text: `text, up to ${f.max}`, long: `long text, up to ${f.max}`, date: "date", time: "time with zone", num: `whole number, ${f.min} to ${f.max}`, yes: "yes or no", link: `link to ${TYPES[f.to]?.table}`, pick: f.values?.map((v) => (say(v, type) === v ? v : `${v} (${say(v, type)})`)).join(", ") })[f.as];
const page = ORDER.map((t) => { const d = TYPES[t]; return `## ${d.table}\n\n${d.name}. IDs start with ${d.code}.${d.lazy ? " Sent only when it is opened." : ""}${d.one ? ` Only one may exist for each ${[d.one.by, ...d.one.and].join(", ")}${d.one.ever ? ", archived ones included" : ""}.` : ""}\n\n| Field | Shown as | Holds | Needed | Since |\n|---|---|---|---|---|\n${Object.entries(d.fields).map(([k, f]) => `| ${k} | ${f.label} | ${kind(f, t)} | ${f.need ? "yes" : ""}${f.kept ? " (worked out)" : ""} | ${f.since ?? d.since ?? 1} |`).join("\n")}\n`; });
mkdirSync(at("docs"), { recursive: true });
writeFileSync(at("docs/SCHEMA.md"), `# The database, version ${SCHEMA}\n\nMade by \`npm run build\` from \`crm/shared/model.js\`, which is the only place a field is defined. Every record also has a\npermanent \`id\`, a \`version\`, an \`archived\` flag and \`updated_at\`.\n\nBeside the records there are five more tables: \`changes\` (one row per save), \`revisions\` (the full record after each save, which\ncannot be rewritten), \`counters\` (the last number used for each kind), \`settings\`, and \`kept\` (answers worked out once for each\nchange and day).\n\n${page.join("\n")}`);
console.log(list.length, "statements,", ORDER.length, "kinds of record");
