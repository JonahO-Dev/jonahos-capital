// One queue of open questions, for the website, the assistants, the Sheet and, later, Dot.
// Some are saved, because someone asked. The rest are worked out from the records each time.
// Both have an id that stays the same, so no question is asked twice under two names.
import { plain } from "./model.js";
import { roleName, unsettled } from "./views.js";

const RANK = { high: 0, normal: 1, low: 2 }, WORKED_OUT = /^(happened|finished)\|/;
const options = (q) => JSON.parse(q.choices ?? "[]");
// Something else already settled it: one of the answers is true in the records now.
const answered = (b, q) => q.kind !== "offer" && options(q).some((c) => c.changes?.length && c.changes.every((x) => { const r = x.do === "edit" && b.get(x.type, x.id); return r && Object.entries(x.set).every(([k, v]) => (r[k] ?? null) === v); }));

const moot = (b, q, keys) => (WORKED_OUT.test(q.about ?? "") && !keys.has(q.about)) || answered(b, q);

export function pending(b, today, { later = false } = {}) {
  const saved = b.all("question"), about = new Set(saved.map((q) => q.about).filter(Boolean)), loose = unsettled(b, today), keys = new Set(loose.map((u) => u.key)), out = [];
  for (const q of saved) if (q.state === "open" && (!!q.snooze_day && q.snooze_day > today) === later) {
    if (moot(b, q, keys)) continue;
    const app = b.get("application", q.application);
    out.push({ id: q.id, kind: q.kind, ask: q.prompt, known: q.evidence ?? q.detail ?? null, choices: options(q).map((c) => c.say), level: q.kind === "offer" ? "high" : q.level ?? "normal", by: q.by_day, since: null, until: q.snooze_day, topic: q.topic ?? "recruiting", name: b.get("person", q.person)?.name ?? (app ? roleName(b, b.get("role", app.role)) : null), open: q.person ?? q.application ?? null, saved: true });
  }
  if (!later) for (const u of loose) if (!about.has(u.key)) out.push({ id: u.key, kind: u.kind, ask: u.prompt, known: u.known, choices: u.choices.map((c) => c.say), level: u.level, by: null, since: u.day, until: null, topic: "recruiting", name: null, open: u.type === "stage" ? b.get("stage", u.id).application : u.id, saved: false });
  return out.sort((x, y) => (y.kind === "offer") - (x.kind === "offer") || RANK[x.level] - RANK[y.level] || (x.by ?? "9").localeCompare(y.by ?? "9") || (y.since ?? "").localeCompare(x.since ?? "") || x.id.localeCompare(y.id));
}

// The small version for a morning message: what is urgent, then one bundle of the rest. Emails that
// the rules could not read are kept apart, because an assistant that can open them need not ask him.
export function feed(b, today, { urgent = 5, routine = 5 } = {}) {
  const every = pending(b, today), mail = every.filter((q) => q.kind === "unread"), all = every.filter((q) => q.kind !== "unread"), small = (q) => ({ id: q.id, ask: q.ask, choices: [...q.choices.filter((c) => c !== "None of these"), "Ask me later"], priority: q.level, ...(q.by && { answer_by: q.by }), ...(q.known && { known: q.known }), ...(q.name && { about: q.name }) });
  const now = all.filter((q) => q.level === "high"), rest = all.filter((q) => q.level !== "high");
  return { open: all.length, later: pending(b, today, { later: true }).length, urgent: now.slice(0, urgent).map(small), routine: rest.slice(0, routine).map(small), more: Math.max(0, now.length - urgent) + Math.max(0, rest.length - routine),
    ...(mail.length && { emails_to_read: { count: mail.length, say: "The CRM could not tell what these emails say. With access to his mail, look each one up by its subject and day. Log what it says with crm_log and put its email key in the source, which also closes it here. If it holds no news, answer it with “Nothing to save”. Without that access, ask him.", list: mail.slice(0, 10).map(small) } }) };
}

// Turns his answer into the changes it stands for. A question that was worked out is saved
// with its answer, so it stays in the history and nobody asks it again.
export function settle(b, today, id, { choice, later, words } = {}) {
  const q = b.get("question", id) ?? b.all("question").find((x) => x.about === id), loose = unsettled(b, today), u = q ? null : loose.find((x) => x.key === id);
  if (!q && !u) return { gone: true };
  if (q && q.state !== "open") return { already: q };
  // An offer has a date on it. It is never put off or answered for him.
  if (q?.kind === "offer") return { his: true };
  if (q && moot(b, q, new Set(loose.map((x) => x.key)))) return { gone: true };
  const list = q ? options(q) : u.choices, keep = (set) => (q ? { do: "edit", type: "question", id: q.id, version: q.version, set } : { do: "add", type: "question", about: id, choices: u.choices, set: { kind: u.kind, prompt: u.prompt, evidence: u.known, level: u.level, topic: "recruiting", state: "open", ...set } });
  if (later) return { changes: [keep({ snooze_day: later })] };
  if (words) return { changes: [keep({ state: "answered", answer: "In your own words", resolution: words })] };
  const at = typeof choice === "number" ? choice : list.findIndex((c) => plain(c.say) === plain(choice));
  if (!list[at]) return { unclear: list.map((c) => c.say) };
  return q ? { answer: { id: q.id, choice: at } } : { changes: [...list[at].changes, keep({ state: "answered", answer: list[at].say })] };
}
