// Who he knows, where the gaps are, and who could open a door. A recorded introduction and a
// possible one are never mixed: "sure" is true only when someone offered it or he asked for it.
import { plain, say, sure } from "./model.js";
import { applicationFor, gap, live, mainCycle, namesOf, shortDate, stagesOf, wasSent } from "./views.js";

export const LEVEL = { strong: 3, warm: 2, responded: 1, contacted: 0, prospect: -1 };
const near = (p) => LEVEL[p.strength] >= 2, open = (p) => p.contact === "open";
const words = (s) => ` ${plain(s)} `;
// A firm's names the way they would stand inside a sentence, its own name first.
const spoken = (f) => namesOf(f).map((n) => ` ${n.all.join(" ")} `);
export const family = (b, id) => { const f = b.get("firm", id), out = new Set([id]); if (f?.parent) out.add(f.parent); for (const x of b.where("firm", "parent", id)) out.add(x.id); return [...out]; };

// The next date that matters for one role, and how far it can be trusted.
export function nextDate(b, role, today) {
  const app = applicationFor(b, role.id);
  if (app && !live(app)) return null;
  const list = [];
  if (!wasSent(app)) for (const d of b.where("role_date", "role", role.id)) if (["opens", "deadline"].includes(d.kind) && b.day(d) >= today) list.push({ day: b.day(d), at: d.at, what: d.kind === "opens" ? "Opens" : "Closes", sure: sure(d) });
  if (app) for (const s of stagesOf(b, app.id)) if (s.stage === "interview" && s.state === "scheduled" && b.day(s) >= today) list.push({ day: b.day(s), at: s.at, what: say(s.round ?? "interview"), sure: true });
  for (const d of b.where("role_date", "role", role.id)) if (d.kind === "event" && b.day(d) >= today && app) list.push({ day: b.day(d), at: d.at, what: "Takes place", sure: true });
  return list.sort((x, y) => y.sure - x.sure || x.day.localeCompare(y.day))[0] ?? null;
}

// One line per firm: people by closeness, the offices and groups they cover, and what is at stake.
export const coverage = (b, today) => b.once("coverage" + today, () => b.all("firm").map((f) => cover(b, f.id, today)).sort((x, y) => y.stake - x.stake || x.close - y.close || x.name.localeCompare(y.name)));
// Each firm is worked out when it is first asked for, because most questions concern a few of them.
const cover = (b, id, today) => b.once("cover" + id + today, () => oneFirm(b, b.get("firm", id), today));
function oneFirm(b, f, today) {
  if (!f) return null;
  const cycle = mainCycle(b)?.id, people = b.where("person", "firm", f.id), known = people.filter((p) => LEVEL[p.strength] >= 1), roles = b.where("role", "firm", f.id).filter((r) => r.kind === "job" && (!cycle || !r.cycle || r.cycle === cycle));
  const apps = roles.map((r) => applicationFor(b, r.id)), active = apps.filter((a) => a && wasSent(a) && live(a)).length, ahead = roles.filter((r) => !wasSent(applicationFor(b, r.id))).map((r) => nextDate(b, r, today)).filter(Boolean).sort((x, y) => x.day.localeCompare(y.day))[0] ?? null;
  const count = (k) => people.filter((p) => p.strength === k).length, uniq = (k) => [...new Set(known.map((p) => p[k]).filter(Boolean))];
  const soon = !!ahead && gap(today, ahead.day) <= 45, close = count("strong") + count("warm"), stake = (active ? 3 : 0) + (soon ? 3 : 0) + (f.tier ? 4 - f.tier : 0);
  return { id: f.id, name: f.name, kind: f.kind, tier: f.tier, strong: count("strong"), warm: count("warm"), responded: count("responded"), contacted: count("contacted"), prospects: count("prospect"), close, known: known.length, best: [...known].sort((x, y) => LEVEL[y.strength] - LEVEL[x.strength] || (y.last_day ?? "").localeCompare(x.last_day ?? ""))[0] ?? null,
    offices: uniq("office"), teams: uniq("team"), sent: apps.filter(wasSent).length, active, ahead, target: f.target, stake, thin: !close && (active > 0 || soon) };
}

// Ways in, best first. Each one says who, to whom, why, and whether it is recorded or only possible.
// Two into one firm are enough to read, and one friend is not asked for everything.
export const introductions = (b, today) => b.once("introductions" + today, () => {
  const per = {}, used = {};
  return waysIn(b, today).filter((x) => x.sure || ((per[x.firm] = (per[x.firm] ?? 0) + 1) <= 2 && (used[x.via] = (used[x.via] ?? 0) + 1) <= 4));
});
// The best ways into one firm, for its own page and for a question about it. Here it does not
// matter how many other firms the same friend could help with.
export const doors = (b, firm, today) => { let n = 0; return waysIn(b, today).filter((x) => x.firm === firm && (x.sure || ++n <= 2)); };
const waysIn = (b, today) => b.once("ways" + today, () => ranked(b, today));
function ranked(b, today) {
  const out = [], seen = new Set();
  const push = (kind, firm, via, to, name, reason, sureOf, weight, day) => {
    const c = cover(b, firm, today), key = [kind, firm, via.id, to?.id ?? name ?? ""].join("|");
    // A possible way in is only worth reading where he has something at stake.
    if (!c || !open(via) || seen.has(key) || (!sureOf && !c.stake)) return;
    seen.add(key);
    // A firm he has something riding on, where he knows nobody well, is worth the most.
    const need = c.stake + (c.close ? 0 : 3);
    out.push({ key, kind, firm, firm_name: c.name, via: via.id, via_name: via.name, to: to?.id ?? null, to_name: to?.name ?? name ?? null, reason, sure: sureOf, day: day ?? null, need, score: Math.round(need * LEVEL[via.strength] * weight * (sureOf ? 1.6 : 1)) });
  };
  for (const i of b.all("intro")) if (["offered", "asked"].includes(i.state)) {
    const via = b.get("person", i.giver), to = b.get("person", i.other);
    if (!via || LEVEL[via.strength] < 1) continue;
    const said = i.other_name && words(i.other_name), named = said && b.all("firm").find((f) => said.includes(spoken(f)[0])), firm = to?.firm ?? named?.id ?? via.firm;
    if (firm) push("offer", firm, via, to, i.other_name, i.state === "offered" ? `Offered on ${shortDate(i.day)}. Nothing says it was made.` : `You asked on ${shortDate(i.day)}.`, true, 1.5, i.day);
  }
  const friends = b.all("person").filter((p) => near(p) && open(p));
  for (const p of friends) if (p.firm) for (const id of family(b, p.firm)) {
    const roles = b.where("role", "firm", id).filter((r) => r.kind === "job" && r.cycle === mainCycle(b)?.id && (!applicationFor(b, r.id) || live(applicationFor(b, r.id))));
    if (!roles.length) continue;
    const other = roles.find((r) => r.team && plain(r.team) !== plain(p.team)) ?? roles[0];
    push("inside", id, p, null, other.team ? `someone in ${other.team}` : "someone on the team", `${id === p.firm ? "Works there" : `Works at ${b.get("firm", p.firm).name}, part of the same firm`}, and you know each other.`, false, 1.1);
  }
  const known = b.all("job").length ? b.all("firm").map((f) => [f, spoken(f).filter((n) => n.length > 5)]) : [];
  for (const j of b.all("job")) {
    const p = b.get("person", j.person), said = words(`${j.title ?? ""} ${j.firm_name ?? ""}`);
    if (!p || !near(p) || !open(p)) continue;
    for (const [f, names] of known) if (f.id !== p.firm && (j.firm === f.id || names.some((n) => said.includes(n)))) push("worked", f.id, p, null, "a former colleague", `Worked there before: ${j.title ?? j.firm_name}.`, false, 1);
  }
  // Two people in the same small group may know each other. A school or a city is too wide to say.
  const groups = {};
  for (const t of b.all("tie")) if (["club", "program"].includes(t.kind)) (groups[t.name] ??= []).push(t.person);
  for (const [name, ids] of Object.entries(groups)) if (ids.length <= 40) {
    const inside = ids.map((i) => b.get("person", i)).filter(Boolean);
    for (const via of inside.filter((p) => near(p) && open(p))) for (const to of inside) if (to.id !== via.id && to.firm && to.firm !== via.firm && LEVEL[to.strength] <= 0 && to.contact === "open" && b.get("firm", to.firm)) push("shared", to.firm, via, to, null, `Both are in ${name}. Whether they know each other is not recorded.`, false, 0.6);
  }
  return out.sort((x, y) => y.score - x.score || y.sure - x.sure || x.key.localeCompare(y.key));
}

// Close relationships at a firm where nothing is in progress this cycle.
export function stalled(b) {
  const cycle = mainCycle(b)?.id;
  return b.all("person").filter((p) => near(p) && open(p) && p.firm && !["school", "program", "public", "company"].includes(b.get("firm", p.firm)?.kind)).filter((p) => !family(b, p.firm).flatMap((f) => b.where("role", "firm", f)).some((r) => r.kind === "job" && r.cycle === cycle && wasSent(applicationFor(b, r.id)))).map((p) => ({ id: p.id, name: p.name, firm: p.firm, strength: p.strength, open: family(b, p.firm).flatMap((f) => b.where("role", "firm", f)).filter((r) => r.kind === "job" && r.cycle === cycle).length })).sort((x, y) => y.open - x.open || LEVEL[y.strength] - LEVEL[x.strength] || x.name.localeCompare(y.name));
}

// The map ----------------------------------------------------------------------
// Circles in groups, laid out the same way every time, so a person stays where he last saw them.
const SPECIFIC = ["club", "program", "school", "employer", "hometown", "other"];
export function groupOf(b, p, by) {
  if (by === "firm") return b.get("firm", p.firm)?.name ?? "No firm saved";
  if (by === "office") return p.office ?? "No office saved";
  const list = b.where("tie", "person", p.id).sort((x, y) => SPECIFIC.indexOf(x.kind) - SPECIFIC.indexOf(y.kind) || b.where("tie", "name", x.name).length - b.where("tie", "name", y.name).length);
  return list[0]?.name ?? "Nothing shared saved";
}
const SIZE = { strong: 12, warm: 9.5, responded: 7.5, contacted: 6, prospect: 5 };
// Up to ROOMY people, everyone's name is written under them, in rows inside a box. Beyond that the
// groups are circles, and names appear on hover, on focus or when he picks one group.
const ROOMY = 64, CELL = [92, 40];
const wide1 = (name) => Math.min(30, name.length) * 6.1;
export function relationMap(b, { by = "firm", level = "warm", focus = null, find = "", possible = false, wide = true, today } = {}) {
  const lowest = LEVEL[level] ?? 2, want = plain(find), links = b.all("intro").filter((i) => i.other && ["named", "made"].includes(i.state) && b.get("person", i.giver) && b.get("person", i.other)).map((i) => ({ from: i.giver, to: i.other, state: i.state, sure: true, day: i.made_day ?? i.day }));
  const maybe = possible ? introductions(b, today).filter((x) => x.kind === "shared" && x.to).slice(0, 24).map((x) => ({ from: x.via, to: x.to, state: "possible", sure: false, why: x.reason })) : [], all = [...links, ...maybe];
  const ids = new Set(b.all("person").filter((p) => LEVEL[p.strength] >= lowest).map((p) => p.id));
  for (const l of all) { ids.add(l.from); ids.add(l.to); }
  let people = [...ids].map((i) => b.get("person", i)).map((p) => ({ p, group: groupOf(b, p, by) }));
  // Looking for someone, or at one group, also keeps the people they are linked to.
  const only = (hit, list) => people.filter((x) => hit.has(x.p.id) || list.some((l) => (l.from === x.p.id && hit.has(l.to)) || (l.to === x.p.id && hit.has(l.from))));
  if (want) people = only(new Set(people.filter(({ p, group }) => plain(`${p.name} ${group} ${p.team ?? ""} ${p.office ?? ""} ${b.get("firm", p.firm)?.name ?? ""}`).includes(want)).map((x) => x.p.id)), links);
  if (focus) people = only(new Set(people.filter((x) => x.group === focus).map((x) => x.p.id)), all);
  const groups = new Map(), names = people.length <= ROOMY;
  for (const x of people.sort((x, y) => LEVEL[y.p.strength] - LEVEL[x.p.strength] || x.p.id.localeCompare(y.p.id))) (groups.get(x.group) ?? groups.set(x.group, []).get(x.group)).push(x.p);
  const boxes = [];
  for (const [name, list] of groups) {
    const across = Math.min(list.length, Math.max(1, Math.round(Math.sqrt(list.length * (wide ? 0.9 : 0.5))))), rows = Math.ceil(list.length / across);
    const inner = list.map((p, k) => {
      if (!names) { const d = k ? 17 * Math.sqrt(k) : 0, a = k * 2.39996; return { p, x: d * Math.cos(a), y: d * Math.sin(a), r: SIZE[p.strength] }; }
      const row = Math.floor(k / across), here = row === rows - 1 ? list.length - row * across : across;
      return { p, x: ((k % across) - (here - 1) / 2) * CELL[0], y: (row - (rows - 1) / 2) * CELL[1] - 6, r: SIZE[p.strength] };
    });
    const r = names ? 0 : Math.max(24, ...inner.map((n) => Math.hypot(n.x, n.y) + n.r + 8)), w = names ? (across * CELL[0]) / 2 + 2 : r, h = names ? (rows * CELL[1]) / 2 + 4 : r;
    // The space a group takes includes its name, so two names never sit on top of each other.
    boxes.push({ name, list: inner, r, w, h, hw: Math.max(w, wide1(name) / 2) + 7, hh: h + 13 });
  }
  boxes.sort((x, y) => y.hw * y.hh - x.hw * x.hh || x.name.localeCompare(y.name));
  const placed = [], stretch = wide ? 1.7 : 0.6;
  let from = 0;
  for (const g of boxes) {
    let spot = { x: 0, y: 0 };
    search: for (let d = placed.length > 14 ? Math.max(0, from - 170) : 0; placed.length && d < 6000; d += 8) for (let k = 0; k < 40; k++) { const x = d * stretch * Math.cos((k * Math.PI) / 20), y = d * Math.sin((k * Math.PI) / 20); if (placed.every((q) => Math.abs(q.x - x) > q.hw + g.hw || Math.abs(q.y - y) > q.hh + g.hh)) { spot = { x, y }; from = d; break search; } }
    placed.push({ ...g, ...spot });
  }
  const nodes = [], at = new Map(), box = [1e9, 1e9, -1e9, -1e9];
  for (const g of placed) {
    box[0] = Math.min(box[0], g.x - g.hw); box[1] = Math.min(box[1], g.y - g.hh - 8); box[2] = Math.max(box[2], g.x + g.hw); box[3] = Math.max(box[3], g.y + g.hh);
    for (const n of g.list) { const node = { id: n.p.id, name: n.p.name, strength: n.p.strength, group: g.name, x: g.x + n.x, y: g.y + n.y, r: n.r }; nodes.push(node); at.set(node.id, node); }
  }
  return { nodes, names, groups: placed.map(({ name, x, y, r, w, h, list }) => ({ name, x, y, r, w, h, n: list.length })), links: all.filter((l) => at.has(l.from) && at.has(l.to)).map((l) => ({ ...l, a: at.get(l.from), z: at.get(l.to) })), box: placed.length ? box : [0, 0, 1, 1] };
}
