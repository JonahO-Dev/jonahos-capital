// Two things he has only so much of: the applications a firm allows, and time for tests.
// Pure functions over plain rows, shared by the website and the assistants.
import { allowance, applicationFor, gap, live, mainCycle, needed, opportunities, wasSent } from "./views.js";
import { STATUSES } from "./model.js";

// Every firm with a limit: what has been spent, on what, and what is best to spend the rest on.
// The order comes from the same ranking as the Pipeline, so both always agree.
export const limits = (b, today) => b.once("limits" + today, () => {
  const cycle = mainCycle(b)?.id ?? null, ranked = opportunities(b, today);
  return b.all("firm").filter((f) => f.cap).map((f) => {
    const a = allowance(b, f, cycle), here = new Set(a.firms), open = ranked.filter((o) => here.has(b.get("role", o.id).firm) && (!cycle || !b.get("role", o.id).cycle || b.get("role", o.id).cycle === cycle));
    const saved = b.all("role").filter((r) => here.has(r.firm) && r.kind === "job" && (!cycle || !r.cycle || r.cycle === cycle));
    return { firm: f.id, name: f.name, cap: f.cap, used: a.used, left: a.left, shared: a.firms.length > 1, unnamed: a.unnamed, sent: a.roles.map((r) => ({ role: r.id, name: r.name, office: r.office, firm: b.get("firm", r.firm)?.name, status: applicationFor(b, r.id)?.status, day: applicationFor(b, r.id)?.sent_day })), best: open.map((o, i) => ({ ...o, pick: i < a.left })), roles: saved.length };
  }).sort((x, y) => (y.left > 0) - (x.left > 0) || (y.best.length > 0) - (x.best.length > 0) || (x.best[0]?.day ?? "9").localeCompare(y.best[0]?.day ?? "9") || x.name.localeCompare(y.name));
});
// Firms where he has more than one role in play and nothing says how many are allowed.
export const unlimited = (b, today) => {
  const cycle = mainCycle(b)?.id ?? null, open = opportunities(b, today), capped = new Set(limits(b, today).flatMap((l) => allowance(b, b.get("firm", l.firm), cycle).firms));
  return b.all("firm").filter((f) => !capped.has(f.id)).map((f) => ({ firm: f.id, name: f.name, sent: b.where("role", "firm", f.id).filter((r) => r.kind === "job" && (!cycle || r.cycle === cycle) && wasSent(applicationFor(b, r.id))).length, open: open.filter((o) => b.get("role", o.id).firm === f.id).length })).filter((x) => x.open > 0 && x.sent + x.open > 1).sort((x, y) => y.sent - x.sent || y.open - x.open || x.name.localeCompare(y.name));
};

// Results of these tests can count at more than one firm, or for every application at one. A recorded
// video or a writing task answers one firm's own questions.
export const SHARED = ["Pymetrics", "Suited", "Criteria", "Predictive Index", "SHL"];
// Every test: what is still to do, what nobody is sure about, and the results he already has.
export const wallet = (b, today) => b.once("wallet" + today, () => {
  const all = b.all("assessment").map((t) => {
    const apps = b.where("assessment_use", "assessment", t.id).map((u) => b.get("application", u.application)).filter(Boolean), roles = apps.map((a) => ({ role: a.role, firm: b.get("firm", b.get("role", a.role)?.firm)?.name, name: b.get("role", a.role)?.name, status: STATUSES[a.status], live: live(a) }));
    return { test: t, id: t.id, name: t.name, provider: t.provider, state: t.state, due: b.day(t, "due_day", "due_at"), at: t.due_at, done: t.done_day, until: t.good_until, reuse: t.reuse, note: t.note, roles, firms: [...new Set(roles.map((r) => r.firm).filter(Boolean))], needed: needed(b, t) };
  });
  const done = all.filter((t) => t.state === "done").sort((x, y) => (y.done ?? "").localeCompare(x.done ?? "")), by = Map.groupBy(done.filter((t) => t.provider), (t) => t.provider);
  // A result only helps while it still counts, if anyone knows until when.
  const earlier = (t) => (t.provider ? by.get(t.provider)?.find((d) => d.id !== t.id && (d.reuse || SHARED.includes(t.provider)) && (!d.until || d.until >= today)) ?? null : null);
  const todo = all.filter((t) => t.state === "open" && t.needed).map((t) => ({ ...t, late: !!t.due && t.due < today, earlier: earlier(t) })).sort((x, y) => (x.due ?? "9").localeCompare(y.due ?? "9") || x.name.localeCompare(y.name));
  const unsure = all.filter((t) => t.state === "unclear" && t.needed).map((t) => ({ ...t, earlier: earlier(t) })).sort((x, y) => (y.due ?? "").localeCompare(x.due ?? "") || x.name.localeCompare(y.name));
  const results = [...by.entries()].map(([provider, l]) => ({ provider, last: l[0], shared: SHARED.includes(provider) || l.some((t) => t.reuse), days: l[0].done ? gap(l[0].done, today) : null, over: !!l[0].until && l[0].until < today, count: l.length, firms: [...new Set(l.flatMap((t) => t.firms))], waiting: [...todo, ...unsure].filter((t) => t.provider === provider) })).sort((x, y) => y.waiting.length - x.waiting.length || (y.last.done ?? "").localeCompare(x.last.done ?? ""));
  return { todo, unsure, results, past: all.filter((t) => ["expired", "waived"].includes(t.state) || (["open", "unclear"].includes(t.state) && !t.needed) || (t.state === "done" && !t.provider)).sort((x, y) => (y.done ?? y.due ?? "").localeCompare(x.done ?? x.due ?? "")) };
});
