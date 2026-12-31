// Minifiers pick new short names every time, so two releases look different almost everywhere.
// This gives each variable the name it had in the last release, wherever the code around it is
// the same. A release can then be compared with the one before it, line by line. The result is
// parsed again, and every name must still point to the same variable, or the build stops.
import { parse } from "acorn";
import { analyze } from "eslint-scope";

const RESERVED = new Set("arguments as async await break case catch class const continue debugger default delete do else enum eval export extends false finally for from function get if implements import in instanceof interface let new null of package private protected public return set static super switch this throw true try typeof undefined var void while with yield NaN Infinity".split(" "));
function read(text) {
  const tokens = [], tree = parse(text, { ecmaVersion: 2022, sourceType: "module", onToken: tokens, ranges: true }), manager = analyze(tree, { ecmaVersion: 2022, sourceType: "module", ignoreEval: true });
  // Which variable each name in the text stands for, and the names that belong to nobody here.
  const at = new Map(), vars = [], free = [];
  for (const scope of manager.scopes) {
    for (const v of scope.variables) {
      const spots = new Set([...v.identifiers, ...v.references.map((r) => r.identifier)].map((n) => n.start));
      if (!spots.size) continue;
      const one = { scope, name: v.name, spots, uses: v.references.map((r) => r.from) };
      vars.push(one);
      for (const p of spots) at.set(p, one);
    }
    for (const r of scope.references) if (!r.resolved) free.push({ name: r.identifier.name, from: scope });
  }
  // {a} means {a: a}. Renaming the variable must leave the key alone.
  const short = new Map();
  (function walk(n) {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "Property" && n.shorthand) short.set(n.key.start, (x) => `${n.key.name}:${x}`);
    if (n.type === "ExportSpecifier" && n.local.start === n.exported.start) short.set(n.local.start, (x) => `${x} as ${n.exported.name}`);
    if (n.type === "ImportSpecifier" && n.local.start === n.imported.start) short.set(n.local.start, (x) => `${n.imported.name} as ${x}`);
    for (const k in n) if (k !== "range") { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  })(tree);
  const list = tokens.filter((t) => t.end > t.start || t.type.label === "template").map((t) => ({ start: t.start, end: t.end, text: text.slice(t.start, t.end), one: at.get(t.start) ?? null }));
  return { text, vars, free, short, list, // A long string split over two lines is the same string.
    keys: list.map((t) => (t.one ? "·" : t.text.replaceAll("\\\n", ""))) };
}
const above = (s) => { const out = []; for (let x = s; x; x = x.upper) out.push(x); return out; };

export function keepNames(text, before) {
  const now = read(text), old = read(before), K = 5, index = new Map(), pair = new Int32Array(now.list.length).fill(-1), votes = new Map();
  for (let j = 0; j + K <= old.keys.length; j++) { const k = old.keys.slice(j, j + K).join("\u0001"); index.has(k) ? index.get(k).push(j) : index.set(k, [j]); }
  for (let i = 0, next = 0; i < now.keys.length; ) {
    let best = 0, from = -1;
    for (const j of index.get(now.keys.slice(i, i + K).join("\u0001")) ?? []) {
      let n = K;
      while (now.keys[i + n] !== undefined && now.keys[i + n] === old.keys[j + n]) n++;
      if (n > best || (n === best && Math.abs(j - next) < Math.abs(from - next))) [best, from] = [n, j];
    }
    if (!best) { i++; continue; }
    for (let n = 0; n < best; n++) {
      pair[i + n] = from + n;
      const a = now.list[i + n].one, b = old.list[from + n].one;
      if (a && b) { if (!votes.has(a)) votes.set(a, new Map()); votes.get(a).set(b, (votes.get(a).get(b) ?? 0) + best); }
    }
    i += best; next = from + best;
  }
  // A name is taken where another variable, or a name from outside, would be hidden or caught by it.
  const inside = new Map(now.vars.map((v) => [v, new Set(v.uses.flatMap(above))])), named = new Map(), outer = new Map(now.vars.map((v) => [v, new Set(above(v.scope))]));
  const taken = (v, name) => {
    if (RESERVED.has(name) || now.free.some((f) => f.name === name && above(f.from).includes(v.scope))) return true;
    for (const u of named.get(name) ?? []) if (u.scope === v.scope || (outer.get(u).has(v.scope) && inside.get(v).has(u.scope)) || (outer.get(v).has(u.scope) && inside.get(u).has(v.scope))) return true;
    return false;
  };
  const give = (v, name) => { v.to = name; named.has(name) ? named.get(name).push(v) : named.set(name, [v]); };
  const wishes = [...votes].flatMap(([v, m]) => [...m].map(([o, n]) => [v, o, n])).sort((x, y) => y[2] - x[2]);
  for (const v of now.vars) if (v.name === "arguments") give(v, v.name);
  for (const [v, o] of wishes) if (!v.to && !taken(v, o.name)) give(v, o.name);
  const LETTERS = "etaoinsrhldcumfpgwybvkxjqzETAOINSRHLDCUMFPGWYBVKXJQZ$_", nth = (n) => (n < 54 ? LETTERS[n] : LETTERS[Math.floor(n / 54) - 1] + LETTERS[n % 54]);
  for (const v of now.vars) if (!v.to) for (const name of (function* () { yield v.name; for (let n = 0; n < 2900; n++) yield nth(n); })()) if (!taken(v, name)) { give(v, name); break; }
  // The same line breaks as before, where both sides of the break are the same.
  let out = "", end = 0;
  now.list.forEach((t, i) => {
    const gap = text.slice(end, t.start), j = pair[i], was = i && j > 0 && pair[i - 1] === j - 1 ? before.slice(old.list[j - 1].end, old.list[j].start) : null;
    out += (was !== null && !/\S/.test(was + gap) && was.includes("\n") ? was : gap) + (t.one && t.one.to !== t.text ? (now.short.get(t.start) ?? ((x) => x))(t.one.to) : !t.one && j >= 0 ? old.list[j].text : t.text);
    end = t.end;
  });
  out += text.slice(end);
  // Proof: the same variables, in the same places, in the same order.
  const check = read(out), number = (r) => { const seen = new Map(); return r.list.filter((t) => t.one).map((t) => (seen.has(t.one) || seen.set(t.one, seen.size), seen.get(t.one))).join(); };
  if (number(check) !== number(now) || check.free.map((f) => f.name).join() !== now.free.map((f) => f.name).join()) throw new Error("Renaming changed what a name points to.");
  return out;
}
