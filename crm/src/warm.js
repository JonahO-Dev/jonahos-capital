// Cloudflare's free plan allows little processing time for each request, and the first use of any
// code takes the longest, because that is when it is prepared to run. So every time the program
// starts, it asks itself one question of each kind about a tiny invented CRM. That happens before
// anyone is waiting and does not count against a request.
//
// Nothing is read or saved. The "database" here is the short list below, and what it is told to
// save goes nowhere. If any of this ever fails, the program starts all the same.
import { ORDER, SCHEMA, TYPES } from "../shared/model.js";
import { localDay, shift } from "../shared/views.js";
import { mail } from "./mail.js";
import { call } from "./service.js";
import { sheet } from "./sheet.js";
import { commit, everything, preparation, since } from "./store.js";

const ZONE = "America/New_York", long = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const invented = (today) => {
  const on = (n) => shift(today, n), rows = {
    firm: [{ name: "Quarrystone Bank", aliases: "Quarry", kind: "bank", tier: 1, cap: 3 }, { name: "Quarrystone Credit", kind: "bank", parent: "F0001" }],
    cycle: [{ name: "Summer 2028", kind: "summer", active: 1 }],
    person: [{ name: "Ann Example", firm: "F0001", team: "Credit", strength: "warm", contact: "open", origin: "cold_email", last_day: on(-9) }, { name: "Ben Example", firm: "F0002", strength: "contacted", contact: "open", origin: "cold_email", last_day: on(-20) }],
    job: [{ person: "C0001", firm: "F0002", title: "Analyst" }],
    contact: [{ person: "C0001", kind: "email", value: "ann@example.com", status: "works" }],
    tie: [{ person: "C0001", name: "Example Club", kind: "club" }, { person: "C0002", name: "Example Club", kind: "club" }],
    role: [{ firm: "F0001", cycle: "Y0001", name: "Credit Summer Analyst Program", kind: "job", team: "Credit", office: "New York, NY", requisition: "REQ-101", eligible: "yes", fit: 3 }, { firm: "F0002", cycle: "Y0001", name: "Investment Banking Summer Analyst", kind: "job", office: "Chicago", eligible: "yes" }],
    role_date: [{ role: "R0002", kind: "deadline", day: on(5), certainty: "confirmed" }],
    application: [{ role: "R0001", route: "cold", status: "interview", sent_day: on(-30) }],
    stage: [{ application: "A0001", stage: "submitted", day: on(-30), state: "done", certainty: "confirmed" }, { application: "A0001", stage: "interview", round: "first", day: on(4), state: "scheduled", certainty: "confirmed" }, { application: "A0001", stage: "interview", round: "second", day: on(-2), state: "scheduled", certainty: "reported" }, { application: "A0001", stage: "interview", round: "phone", day: on(-12), state: "done", certainty: "confirmed" }],
    assessment: [{ name: "Example test", state: "open", due_day: on(3) }], assessment_use: [{ assessment: "S0001", application: "A0001" }],
    attempt: [{ person: "C0001", channel: "email", step: "first", route: "cold", cycle: "Y0001", day: on(-16), delivery: "sent" }, { person: "C0002", channel: "email", step: "first", route: "cold", cycle: "Y0001", day: on(-20), delivery: "sent" }],
    reply: [{ person: "C0001", attempt: "O0001", kind: "personal", day: on(-14) }],
    meeting: [{ name: "Ann Example", purpose: "networking", came_from: "email", attempt: "O0001", day: on(-9), state: "done" }, { name: "Ben Example", purpose: "networking", came_from: "email", day: on(-3), state: "scheduled" }],
    meeting_person: [{ meeting: "M0001", person: "C0001" }, { meeting: "M0002", person: "C0002" }],
    note: [{ person: "C0001", meeting: "M0001", kind: "conversation", day: on(-9), body: "An example." }, { person: "C0001", kind: "next", day: on(-9), body: "An example." }],
    intro: [{ giver: "C0001", other_name: "someone at Quarrystone Credit", state: "offered", day: on(-15) }],
    promise: [{ person: "C0001", who: "them", what: "An example", state: "open", day: on(-9), follow_day: on(2) }],
    keep: [{ person: "C0001", circle: "mentor", every: "w4" }], moment: [{ person: "C0001", kind: "date", what: "An example", day: on(9), yearly: 1, certainty: "confirmed" }, { firm: "F0001", kind: "firm", what: "An example", day: on(-2), certainty: "confirmed" }],
    milestone: [{ name: "An example", day: on(-1), state: "open" }], told: [{ milestone: "GN0001", person: "C0002", state: "told", day: on(-1) }], style: [{ name: "An example", rule: "An example.", place: 1 }],
    task: [{ name: "An example", kind: "follow_up", state: "open", level: "normal", due_day: on(1) }],
    question: [{ kind: "which_role", prompt: "Which one?", state: "open", level: "normal", choices: '[{"say":"Yes","changes":[]}]', about: "stage|F0002|rejected||2026-01-02|w=credit;o=;q=;y=;l=;s=;k=;e=" }],
    topic: [["leverage", "Leverage", "technical"], ["covenants", "Covenants", "technical"], ["conflict", "Conflict", "behavioral"]].map(([key, name, kind]) => ({ key, name, kind })), process: [{ application: "A0001", track: "credit" }],
    drill: [["VT0001", "technical", "What is leverage?"], ["VT0001", "technical", "What is net leverage?"], ["VT0002", "technical", "What does a covenant test?"], ["VT0003", "behavioral", "Tell me about a disagreement."]].map(([topic, kind, text], i) => ({ topic, kind, text, key: text.toLowerCase(), level: 1 + (i % 3), minutes: 3, origin: "prepared", state: "active", points: "An example." })),
    session: [{ kind: "practice", format: "drill", state: "done", day: on(-6), partner: "claude", application: "A0001" }, { kind: "mock", format: "mixed", state: "planned", day: on(1), partner: "claude", plan: "VQ0002, VQ0004" }], round: [{ stage: "E0004", application: "A0001", format: "phone", record: "memory", covered: "An example." }],
    answer: [{ drill: "VQ0001", session: "VS0001", day: on(-6), help: "alone", certainty: "reported" }, { drill: "VQ0003", session: "VS0001", day: on(-6), help: "alone", certainty: "reported" }, { drill: "VQ0002", round: "VR0001", day: on(-12), result: "partly", certainty: "reported" }],
    review: [{ answer: "VA0001", grader: "claude", score: 3, day: on(-6), stands: "yes", certainty: "inferred" }, { answer: "VA0002", grader: "claude", score: 1, day: on(-6), stands: "yes", certainty: "inferred" }],
    mistake: [{ what: "An example", kind: "concept", topic: "VT0002", drill: "VQ0003", severity: 2, basis: "ai", day: on(-6), state: "open" }], slip: [{ mistake: "VM0001", answer: "VA0002" }], story: [{ name: "An example", place: "Example Club", state: "draft" }], story_topic: [{ story: "VB0001", topic: "VT0003", fit: 2 }],
    fact: [{ firm: "F0001", kind: "overview", body: "An example.", checked_day: on(-1), certainty: "confirmed", source: "start" }], assignment: [{ name: "An example", kind: "study", state: "open", due_day: on(2) }],
  };
  for (const [t, list] of Object.entries(rows)) list.forEach((r, i) => Object.assign(r, { id: TYPES[t].code + String(i + 1).padStart(4, "0"), version: 1, archived: 0, updated_at: today + "T12:00:00Z" }));
  return rows;
};
const pretend = (rows) => {
  const by = Object.fromEntries(ORDER.map((t) => [TYPES[t].table, rows[t] ?? []])), row = (t) => ({ ...Object.fromEntries(Object.keys(TYPES[t].fields).map((k) => [k, null])) });
  const full = Object.fromEntries(ORDER.map((t) => [TYPES[t].table, (rows[t] ?? []).map((r) => ({ ...row(t), ...r }))]));
  const give = (sql, args = []) => {
    const packed = sql.match(/^SELECT json_group_array\(json_array\((.*?)\)\) AS j FROM (\w+)/);
    if (packed && by[packed[2]]) return [{ j: JSON.stringify(full[packed[2]].map((r) => packed[1].split(",").map((c) => r[c] ?? null))) }];
    // The practice list: every answer with the mark that counts for it.
    if (/row_number\(\) OVER/.test(sql)) { const cols = sql.match(/json_array\((.*?), json\(/)[1].split(", "); return [{ j: JSON.stringify(full.answers.map((a) => [...cols.map((c) => a[c] ?? null), ((r) => r && [r.score, r.grader])(full.reviews.find((x) => x.answer === a.id)) ?? null])) }]; }
    // No practice email has been seen before.
    if (/ WHERE mail = \?/.test(sql)) return [];
    const plain = sql.match(/^SELECT \* FROM (\w+)/);
    if (plain && full[plain[1]]) { const one = / (\w+) = \?1?(?: AND archived = 0)?$/.exec(sql); return full[plain[1]].filter((r) => !one || args.length !== 1 || r[one[1]] === args[0]).map((r) => ({ ...r })); }
    if (/ FROM settings WHERE name NOT LIKE/.test(sql)) return [{ j: "{}" }];
    if (/^SELECT name, value FROM settings/.test(sql)) return [{ name: "schema", value: String(SCHEMA) }, { name: "zone", value: ZONE }, { name: "records", value: "made-up" }, { name: "starter", value: "1" }];
    if (/^SELECT type, n FROM counters/.test(sql)) return ORDER.map((type) => ({ type, n: 9 }));
    if (/^SELECT count\(\*\) AS n, total/.test(sql)) return [{ n: 1, size: 10 }];
    if (/^SELECT \(SELECT max\(seq\)/.test(sql)) return [{ rev: 1, j: "[]" }];
    return /AS n FROM changes/.test(sql) ? [{ n: 1 }] : [];
  };
  const line = (sql, args) => ({ sql, args, bind: (...a) => line(sql, a), all: async () => ({ results: give(sql, args) }), first: async (k) => { const r = give(sql, args)[0] ?? null; return k ? r?.[k] ?? null : r; }, run: async () => ({ meta: {} }) });
  return { prepare: line, batch: async (list) => list.map((s) => ({ results: give(s.sql, s.args), meta: { last_row_id: 2 } })) };
};

export async function warm() {
  const today = localDay(new Date(), ZONE), rows = invented(today), db = pretend(rows), at = { firm: "Quarry", role: "Credit Summer Analyst Program", office: "New York" }, source = "start";
  const asks = [
    () => call(db, "today", {}, "claude"), () => call(db, "questions", {}, "claude"), () => call(db, "find", { firm: "Quarry" }, "claude"), () => call(db, "find", { status: "interview" }, "claude"),
    () => call(db, "applied", at, "claude"), () => call(db, "applied", { firm: "Quarry", role: "Markets Insight Summit", requisition: "REQ-202" }, "claude"), () => call(db, "person", { name: "Ann Example" }, "claude"),
    () => call(db, "log", { event: "stage", stage: "interview", round: "final", day: today, ...at, source }, "claude"), () => call(db, "log", { event: "stage", stage: "rejected", firm: "Quarry", role: "Analyst", source }, "claude"),
    () => call(db, "log", { event: "note", person: "Ann Example", text: "An example.", source }, "claude"),
    ...[["keep_in_touch", {}], ["outreach", { name: "Ann Example" }], ["chat", { person: "Ann Example", day: today, time: "9 AM ET", about: "An example.", advice: ["An example."], i_promised: [{ what: "An example", by: shift(today, 3) }], introductions: [{ name: "Dee Example" }], source }], ["relationship", { kind: "pace", person: "Ann Example", every: "w8", source }], ["relationship", { kind: "moved", person: "Ann Example", to: "Quarry", title: "Associate", source }]].map(([tool, args]) => () => call(db, tool, args, "claude")),
    ...[["prep", { minutes: 15 }], ["brief", { firm: "Quarry" }], ["prep_find", { what: "mistakes" }], ["prep_find", { what: "questions", text: "leverage" }], ["prep_find", { id: "VQ0001" }], ["practice", { firm: "Quarry", minutes: 15, format: "mixed" }], ["practice_log", { session: "VS0002", answers: [{ question: "VQ0002", score: 3, help: "alone", mistakes: [{ what: "An example", kind: "concept" }] }], source }], ["debrief", { firm: "Quarry", round: "phone", record: "memory", covered: "An example.", questions: [{ asked: "An example?", topic: "leverage", went: "good" }], source }], ["prep_save", { kind: "assignment", text: "An example", source }]].map(([tool, args]) => () => call(db, tool, args, "claude")),
    () => everything(db, SCHEMA), () => since(db, 1), () => preparation(db),
    () => commit(db, { request: "a-practice-run-0001", day: today, who: "website", owner: true, changes: [{ do: "edit", type: "person", id: "C0001", version: 1, set: { next: "An example" } }, { do: "add", type: "note", set: { kind: "general", person: "C0001", body: "An example." } }] }),
    // One invented email of each kind, and one with no news in it, so that every pattern has been used.
    ...[["Thank you for applying to Quarrystone Bank", "We received your application for 2029 Markets Summer Analyst - New York (REQ-303)."], ["Update on your application", "Unfortunately, we will not be moving forward with your application for the Credit Summer Analyst Program at Quarrystone Bank."], ["Quarrystone Bank: interview", `We would like to invite you to a second round interview on ${long(shift(today, 6))} at 2:30 PM ET for the Credit Summer Analyst Program.`], ["Complete your HireVue interview", `Quarrystone Bank has invited you to complete a HireVue video interview by ${long(shift(today, 5))} at 11:59 PM ET.`], ["Thank you for completing your assessment", "We received your responses for Quarrystone Bank."], ["Your offer from Quarrystone Bank", "We are pleased to offer you the position of Credit Summer Analyst."], ["Interview rescheduled", `Your interview with Quarrystone Bank has moved to ${long(shift(today, 8))}.`], ["Upcoming deadlines for internships", "Apply now. Register for our webinar."], ["Your Quarrystone Bank application", "Thank you for your patience."]]
      .map(([subject, line], i) => () => mail(db, { step: "news", mail: { key: `practice-${i}`, at: new Date().toISOString(), subject, lines: [line], domain: "jobs.example", bulk: i === 7 } })),
    ...[["sent", {}], ["reply", { thread: true }]].map(([way, more]) => () => mail(db, { step: "letter", mail: { key: "practice-" + way, at: new Date().toISOString(), subject: "An example", person: "C0001", way, ...more } })),
    () => mail(db, { step: "letter", mail: { key: "practice-new", at: new Date().toISOString(), subject: "An example for Quarrystone Bank", way: "sent", stranger: { name: "Cam", maybe: [] } } }),
    () => sheet(db, { step: "sync", rev: 1, loaded: "", today, edits: [{ tab: "People", id: "C0001", set: { Title: ["", "Associate"] } }], adds: [], gone: [] }, () => "practice-run"),
  ];
  for (const ask of asks) try { await ask(); } catch { /* a practice question that fails changes nothing */ }
}
