// The email script's own door. The script sends one email at a time: the subject and the few lines
// that could matter when it is about an application, or only who, when and the subject for a message
// to or from someone in the CRM. The same email sent twice changes nothing the second time.
//
// It saves by the same rules as everyone else. An email is added to an application only when it can
// be about no other one. It never accepts or declines anything, and it never calls an interview done.
import { LOOK, bareSubject, datesIn, firmsIn, moment, readMail, tidy } from "../shared/mail.js";
import { against, namesOther } from "../shared/evidence.js";
import { SHARED } from "../shared/budget.js";
import { plain, say } from "../shared/model.js";
import { Refusal } from "../shared/rules.js";
import { answers, finish, gap, live, localDay, mainCycle, nextMessage, place, roleKind, sameCode, shift, shortDate, stagesOf } from "../shared/views.js";
import { desk, family, reading, stage, takenBack } from "./service.js";
import { byMail, chosen, coded, near, prepared, setTo, some } from "./store.js";

const LIGHT = { light: true }, APPS = ["role", "application", "stage"], TESTS = ["assessment", "assessment_use"];
const add = (type, set, as) => ({ do: "add", type, set, ...(as && { as }) }), edit = (type, r, set) => ({ do: "edit", type, id: r.id, version: r.version, set });
const date = (d) => shortDate(d, true), clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s ?? null);

export async function mail(db, ask) {
  const set = await prepared(db), today = localDay(new Date(), set.zone);
  if (set.restoring) throw new Refusal("restore", "A restore is in progress on the website.");
  if (ask.step === "start") return start(db, today);
  if (ask.step === "done") return done(db, ask);
  if (!["news", "letter"].includes(ask.step)) throw new Refusal("step", "Unknown step.");
  const m = tidied(ask.mail, today, set.zone);
  return ask.step === "news" ? news(db, m, today, set.zone) : letter(db, m, today, set.zone);
}

// What the script needs to know who is who: names, addresses and recent subjects of the people in
// the CRM. The database writes the text itself, so this costs almost nothing.
async function start(db, today) {
  const [people, firms, threads] = await db.batch([
    db.prepare("SELECT json_group_array(json_array(id, name, firm, json((SELECT json_group_array(value) FROM contacts WHERE person = p.id AND kind = 'email' AND archived = 0)))) AS j FROM people p WHERE archived = 0"),
    db.prepare("SELECT json_group_array(json_array(id, name, aliases)) AS j FROM firms WHERE archived = 0 AND id IN (SELECT firm FROM people WHERE archived = 0)"),
    db.prepare("SELECT json_group_array(json_array(person, subject)) AS j FROM attempts WHERE archived = 0 AND subject IS NOT NULL AND day > ?").bind(shift(today, -60)),
  ]);
  return `{"today":"${today}","look":${JSON.stringify(LOOK)},"people":${people.results[0].j},"firms":${firms.results[0].j},"threads":${threads.results[0].j}}`;
}

// The end of one run. The website shows when it last worked and what it did with each email.
const SHOWN = 80;
async function done(db, ask) {
  const n = (v) => Math.min(9999, Math.max(0, Math.round(+v) || 0)), when = (v) => (Number.isNaN(+new Date(v ?? "")) ? null : new Date(v).toISOString());
  const status = { at: new Date().toISOString(), newest: when(ask.newest), text: when(ask.text), waiting: n(ask.waiting), problems: n(ask.problems) };
  const had = JSON.parse((await db.prepare("SELECT body FROM kept WHERE name = 'mail'").first("body")) ?? "[]"), fresh = list(ask.did).slice(0, 60).map((x) => ({ key: text(x.key, 80), at: when(x.at), subject: text(x.subject, 160), did: text(x.did, 20), what: text(x.what, 200), seq: +x.seq || null })), keys = new Set(fresh.map((x) => x.key));
  const log = [...fresh, ...had.filter((x) => !keys.has(x.key))].sort((x, y) => (y.at ?? "").localeCompare(x.at ?? "")).slice(0, SHOWN);
  await db.batch([setTo(db, "mail", JSON.stringify(status)), db.prepare("INSERT INTO kept (name, stamp, body) VALUES ('mail', '', ?) ON CONFLICT(name) DO UPDATE SET body = excluded.body").bind(JSON.stringify(log))]);
  return { saved: true };
}
const list = (x) => (Array.isArray(x) ? x : []), text = (s, n) => (s === null || s === undefined ? null : tidy(s).slice(0, n) || null);

function tidied(m, today, zone) {
  if (!/^[\w-]{6,60}$/.test(m?.key ?? "")) throw new Refusal("value", "That email has no key.");
  const at = new Date(m.at ?? "");
  if (Number.isNaN(+at)) throw new Refusal("value", "That email has no date.");
  const day = localDay(at, zone);
  return { key: m.key, at, day: day > today ? today : day, subject: text(m.subject, 300) ?? "", domain: text(m.domain, 120)?.toLowerCase() ?? null, firm: /^F\d{4,}$/.test(m.firm ?? "") ? m.firm : null, lines: list(m.lines).slice(0, LOOK.lines).map((s) => text(s, 330)).filter(Boolean), bulk: m.bulk === true, blind: m.blind === true, again: m.again === true,
    person: /^C\d{4,}$/.test(m.person ?? "") ? m.person : null, way: ["sent", "reply", "auto", "bounce"].includes(m.way) ? m.way : null, thread: m.thread === true, answer: m.answer === true, thanks: m.thanks === true, stranger: text(m.stranger?.name, 80) ? { name: text(m.stranger.name, 80), email: text(m.stranger.email, 200)?.toLowerCase() ?? null, maybe: list(m.stranger.maybe).filter((id) => /^C\d{4,}$/.test(id)).slice(0, 6) } : null, how: ["named", "met"].includes(m.how) ? m.how : null, address: text(m.address, 200)?.toLowerCase() ?? null };
}

// What the CRM did, in the few words the script passes on.
const outcome = (r) => ({ did: r.removed ? "removed" : r.saved && !r.asked ? "saved" : r.asked || r.already_asked ? "asked" : "already", what: r.asked ?? r.summary ?? null, seq: r.change ?? null });
const NOTHING = { did: "nothing", what: null, seq: null };

// News about an application -----------------------------------------------------------------
async function news(db, m, today, zone) {
  const { firm, cycle } = await some(db, ["firm", "cycle"], LIGHT), r = readMail(m, firm);
  if (!r) return m.again ? closed(db, m, today, NOTHING) : NOTHING;
  if (r.provider === "Modern Hire") r.provider = "HireVue";
  // A requisition number can name the firm when the words do not.
  if (!r.firm && r.requisition) {
    const at = [...new Set((await coded(db)).filter((x) => sameCode(x.requisition, r.requisition)).map((x) => x.firm))];
    if (at.length === 1) Object.assign(r, { firm: at[0], firm_name: firm.find((f) => f.id === at[0])?.name });
  }
  // The same email again, because an answer was lost or because its text has arrived since.
  const was = await byMail(db, m.key), mine = was.find((s) => !s.archived) ?? null;
  if (was.length && !(mine && m.again)) return { did: mine ? "already" : "removed", what: mine ? "Already recorded" : "You took this back, so it stays that way", seq: null };
  const tests = !!r.also || ["submitted", "test", "tested", "case", "late"].includes(r.kind);
  const rows = tests ? await some(db, [...APPS, ...TESTS, "question"], LIGHT) : { ...(await near(db, APPS, r.firm ? family(firm, [r.firm]) : [])), ...(await some(db, ["question"], LIGHT)) };
  const got = await reading(db, zone, { firm, cycle, ...rows }, (b) => tell(db, b, m, r, today, zone, mine));
  if (!m.blind && got.did !== "nothing") await settled(db, m, today, got, r, firm);
  return m.again ? closed(db, m, today, got) : got;
}
// Before its text could be read, someone may have asked him what this email says, by its subject. Now
// that it is read, there is a better answer than his memory. An earlier email that named a job
// number and no employer is answered too, once another one says whose number it is.
async function settled(db, m, today, got, r, firms) {
  const title = plain(bareSubject(m.subject)), number = got.did !== "asked" && r.firm && /\d{5}/.test(r.requisition ?? "") ? plain(r.requisition) : null;
  const about = (q) => { const said = plain(`${q.prompt} ${q.evidence ?? ""}`); return (title.length >= 15 && !q.about?.startsWith("mail|") && said.includes(title)) || (!!number && ` ${said} `.includes(` ${number} `)); };
  const { question } = await some(db, ["question"], { only: { question: "state = 'open' AND kind IN ('missing', 'unread')" } });
  // A number settles an earlier question only once its application is saved. Until then the question
  // about that application carries the earlier receipt with it.
  const known = !number || (await coded(db)).some((o) => sameCode(o.requisition, r.requisition));
  for (const q of question) if ((known || (title.length >= 15 && plain(q.prompt).includes(title))) && q.id !== got.open && q.about !== `mail|${m.key}` && about(q) && Math.abs(gap(q.updated_at.slice(0, 10), m.day)) <= 14) await desk(db, null, { who: "mail", today, request: `mail-${m.key}-${q.id}`, reason: `Source: Email, ${date(m.day)}: ${clip(bareSubject(m.subject), 150)}` }).send([edit("question", q, { state: "answered", answer: "The email has been read" }), ...(number && q.about?.startsWith("mail|") ? await sentBefore(db, q, m, r, firms) : [])]);
}
// The receipt that arrived before anyone knew whose it was: its day, and the question about it.
async function receiptBefore({ db, m, r, firm }) {
  if (!/\d{5}/.test(r.requisition ?? "")) return [];
  const { question } = await some(db, ["question"], { only: { question: "state = 'open' AND kind IN ('missing', 'unread')" } });
  for (const q of question) {
    const [, day, subject] = /^Email, (\w+ \d+, \d{4}): (.+)$/.exec(q.source ?? "") ?? [];
    if (q.state !== "open" || !q.about?.startsWith("mail|") || !subject || !` ${plain(`${q.prompt} ${q.evidence ?? ""}`)} `.includes(` ${plain(r.requisition)} `) || readMail({ subject, lines: [], day: m.day }, [firm])?.kind !== "submitted") continue;
    return [{ step: { stage: "submitted", state: "done", day: datesIn(day, m.day)[0]?.day ?? m.day, certainty: "confirmed", mail: q.about.slice(5), source: q.source }, close: edit("question", q, { state: "answered", answer: "It was the receipt for this application" }) }];
  }
  return [];
}
async function testBefore({ db, m, firm }) {
  const { question } = await some(db, ["question"], { only: { question: "state = 'open' AND kind = 'missing'" } });
  const near = question.filter((q) => { const day = /^Email, (\w+ \d+, \d{4}): /.exec(q.source ?? "")?.[1], on = day && datesIn(day, m.day)[0]?.day; return q.about?.startsWith("mail|") && q.prompt.startsWith(`${firm.name} sent a test on `) && on && Math.abs(gap(on, m.day)) <= 3; });
  if (near.length !== 1) return null;
  const q = near[0], yes = JSON.parse(q.choices ?? "[]").find((c) => /^Yes, add/.test(c.say));
  return yes ? { changes: yes.changes, close: edit("question", q, { state: "answered", answer: "Its receipt arrived" }) } : null;
}
// If that earlier email was the receipt, the application whose number it had was sent that day.
async function sentBefore(db, q, m, r, firms) {
  const [, day, subject] = /^Email, (\w+ \d+, \d{4}): (.+)$/.exec(q.source ?? "") ?? [];
  if (!subject || readMail({ subject, lines: [], day: m.day }, firms)?.kind !== "submitted") return [];
  const { role, application, stage } = await near(db, APPS, family(firms, [r.firm])), its = role.filter((o) => sameCode(o.requisition, r.requisition)).map((o) => o.id), app = application.filter((a) => its.includes(a.role));
  return app.length === 1 && !stage.some((s) => s.application === app[0].id && RECEIPT.includes(s.stage) && s.state !== "canceled") ? [add("stage", { application: app[0].id, stage: "submitted", state: "done", day: datesIn(day, m.day)[0]?.day ?? m.day, certainty: "confirmed", mail: q.about.slice(5), source: q.source })] : [];
}
// The text of an email came later. Whatever it said settles the question its subject had raised.
async function closed(db, m, today, got) {
  const { question } = await some(db, ["question"], { only: { question: "about = ?1" }, at: `mail|${m.key}` }), q = question[0];
  if (q?.state === "open" && got.open !== q.id) await desk(db, null, { who: "mail", today, request: `mail-${m.key}-read`, reason: q.source && `Source: ${q.source}` }).send([edit("question", q, { state: "answered", answer: "The text of the email arrived" })]);
  return got;
}

async function tell(db, b, m, r, today, zone, mine) {
  const source = clip(`Email, ${date(m.day)}: ${bareSubject(m.subject)}`, 400), quote = r.why && r.why !== bareSubject(m.subject) ? `It says: “${clip(r.why, 260)}”` : null;
  const at = (part = "", more = {}) => ({ ...desk(db, b, { who: "mail", today, request: `mail-${m.key}${m.again ? "-text" : ""}${part}`, number: `${m.key}${m.again ? "-text" : ""}${part}`, reason: `Source: ${clip(source, 200)}`, source, text: null, ...more }) });
  const x = { db, b, m, r, today, zone, source, quote, at, mine, firm: b.get("firm", r.firm), ask: { event: "stage", firm: b.get("firm", r.firm)?.name, office: r.office, requisition: r.requisition, source, on: m.day, ...asked(r) } };
  try {
    if (r.kind === "test" || r.kind === "tested") return await tested(x);
    if (r.kind === "unread" || !x.firm) return await unread(x);
    if (r.kind === "late") return await late(x);
    if (r.kind === "moved") return await moved(x);
    return await step(x);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    if (e.code === "duplicate") return { did: "already", what: e.message, seq: null };
    // The rules would not save it as it stands, so he decides.
    return unread(x);
  }
}

// A program is named for the year it takes place, which is not the year he is recruiting for.
const JOB = /\b(analyst|associate|intern(ship)?)s?\b/i, UNNAMED = /\bnot named\b/i;
const asked = (r) => (r.role && !JOB.test(r.role) ? { role: r.role.replace(/\b20\d\d\b/g, " ").replace(/\s+/g, " ").trim() || r.role, cycle: null } : { role: r.role ?? (["rejected", "offer", "selected", "interview"].includes(r.kind) ? r.group : null), cycle: r.cycle });

// Which application ---------------------------------------------------------------------------
// A different number, office, level or cycle is a different job, whatever the title says.
const apart = (r) => ["requisition", "office", "cycle", "level", "kind"].some((k) => r.facts[k] === "different"), named = (r) => ["role", "team", "division", "requisition"].some((k) => r.facts[k] === "same");
const RECEIPT = ["submitted", "receipt"], sentSteps = (b, r) => (r.application ? stagesOf(b, r.application).filter((s) => RECEIPT.includes(s.stage) && s.state !== "canceled") : []);

// A receipt comes within minutes of an application. So it belongs to one he has just noted down, or
// to a role he had planned to apply for. If there is neither, it is an application nobody has saved.
function receiptFor({ b, m, r }, { hit, list: all }) {
  const near = (s) => Math.abs(gap(s.day, m.day)) <= 3, possible = all.filter((x) => !apart(x));
  const noted = possible.filter((x) => sentSteps(b, x).some((s) => !s.mail && near(s))), begun = possible.filter((x) => x.application && !sentSteps(b, x).length && stagesOf(b, x.application).some(near)), fits = [...noted, ...begun].filter((x) => x.match !== "different" && !["partly", "different"].includes(x.facts.role));
  // One that he, or an old record, wrote down belongs to this receipt unless it is from weeks before.
  if (hit && !sentSteps(b, hit).some((s) => s.mail || (s.certainty === "confirmed" && gap(s.day, m.day) > 14))) return { pick: hit.role };
  if (hit) return { twice: hit };
  if (fits.length === 1) return { pick: fits[0].role };
  if (noted.length) return {};
  const before = possible.find((x) => x.application && x.facts.role === "same");
  if (before) return { twice: before };
  if (!r.role && !r.requisition) { const last = all.find((x) => sentSteps(b, x).some((s) => gap(s.day, m.day) >= -3 && gap(s.day, m.day) <= 14)); if (last) return { twice: last, same: !UNNAMED.test(last.name) && sentSteps(b, last).some((s) => s.mail && Math.abs(gap(s.day, m.day)) <= 1) }; }
  const planned = all.filter((x) => !x.sent && x.active && x.match !== "different"), sure = planned.filter((x) => named(x) && x.facts.role !== "partly");
  return sure.length === 1 ? { pick: sure[0].role } : planned.length ? {} : { make: true };
}
// Everything else answers an application that was sent. When only one is open there and nothing
// speaks against it, a test or an interview needs no role named. A decision always does.
function newsFor({ b, m, r, firm }, { hit, list: all }, stage, easy) {
  if (hit) return { pick: hit.role };
  const steps = (x) => (x.application ? stagesOf(b, x.application) : []), fits = (x) => ["same", "partly"].includes(x.facts.role) || UNNAMED.test(x.name);
  // An application at a sister firm only counts when its title fits.
  const open = all.filter((x) => x.sent && live(b.get("application", x.application)) && !apart(x) && (x.firm === firm.name || named(x)));
  // The same news in a second email. If it names no role and something else is still open there, it
  // could be about that one instead.
  const told = all.filter((x) => !apart(x) && x.match !== "different" && (r.role ? fits(x) : !open.length) && steps(x).some((s) => s.stage === stage && Math.abs(gap(s.day, m.day)) <= 3));
  if (told.length && !easy) return { told: told[0] };
  const clear = open.filter((x) => x.match !== "different"), sure = clear.filter((x) => named(x) && x.facts.role !== "partly");
  // "Partly" means that the email uses every word of the saved title, and some more. An application
  // whose receipt named no role gets its name from the next email that has one.
  if (clear.length === 1 && (sure.length || (open.length === 1 && (easy || clear[0].facts.role === "partly" || (r.role && UNNAMED.test(clear[0].name)))))) return { pick: clear[0].role };
  if (easy && sure.length === 1) return { pick: sure[0].role };
  if (open.length) return {};
  // Everything there is over. News from before that day is old. Later news that names no role could
  // be about any of them, so he is asked.
  // A test, or a job number, is never about an event he only signed up for.
  const over = all.filter((x) => x.application && x.firm === firm.name && !apart(x) && (r.role ? fits(x) : x.sent || !live(b.get("application", x.application)) || !(stage === "assessment" || r.requisition)));
  if (over.some((x) => steps(x).some((s) => s.state === "done" && s.day >= m.day))) return { told: over[0] };
  return over.length ? {} : { make: true };
}

const cycleOf = (b, r) => {
  const year = r.cycle?.match(/20\d\d/)?.[0], fits = b.all("cycle").filter((c) => c.name.includes(year) && (/summer/i.test(r.cycle) || /\bintern/i.test(r.role ?? "") ? c.kind === "summer" : true));
  return !year ? mainCycle(b)?.id ?? null : fits.length === 1 ? fits[0].id : null;
};
// A role, an application and its first steps, in one save.
const whole = ({ b, m, r, source, firm }, sets, { sure, on } = {}) => {
  const name = r.role ?? `Role not named in the email of ${date(m.day)}${r.requisition ? `, job ${r.requisition}` : ""}`;
  // "on" is a role that is saved already and has no application.
  return [...(on ? [] : [{ ...add("role", { firm: firm?.id ?? "@firm", cycle: cycleOf(b, r), name: clip(name, 160), kind: roleKind(name), office: r.office, requisition: r.requisition, eligible: "unclear", source }, "role"), ...(sure && { sure: true }) }]), add("application", { role: on ?? "@role", route: "unknown", source }, "app"), ...[sets].flat().map((set) => add("stage", { application: "@app", ...set }))];
};
// What the email knows and the saved role does not.
const fillIn = ({ b, r }) => (hit) => {
  const role = b.get("role", hit.role), set = { ...(r.requisition && !role.requisition && !b.where("role", "firm", role.firm).some((x) => sameCode(x.requisition, r.requisition)) && { requisition: r.requisition }), ...(r.office && !role.office && { office: r.office }), ...(r.role && UNNAMED.test(role.name) && { name: clip(r.role, 160), kind: roleKind(r.role) }) };
  return Object.keys(set).length && (hit.facts.role !== "different" || UNNAMED.test(role.name)) ? [edit("role", role, set)] : [];
};

const NEW = { rejected: "a rejection", offer: "an offer", selected: "you were selected", interview: "an interview invitation", case: "a case study" };
const STAGE = { submitted: "submitted", rejected: "rejected", offer: "offer", selected: "selected", interview: "interview", case: "case" };
async function step(x) {
  const { db, b, m, r, today, source, quote, firm } = x, tools = x.at(), stageName = STAGE[r.kind], talk = r.kind === "interview", given = talk ? r.day : m.day, day = given ?? m.day, state = !["interview", "case"].includes(stageName) ? "done" : talk && r.day ? "scheduled" : "invited";
  const time = talk && r.day && r.time ? (r.zone ? { at: moment(r.day, r.time, r.zone) } : { clock: r.time }) : {}, note = [quote, time.clock && `The email says ${clockSay(time.clock)}, without a time zone.`].filter(Boolean).join(" ") || null;
  const set = { stage: stageName, round: talk ? r.round : null, day, state, certainty: "confirmed", mail: m.key, source, note: r.kind === "submitted" ? null : note, ...(time.at && { at: time.at }) }, a = { ...x.ask, stage: stageName, round: set.round, day, state: state === "done" ? undefined : state };
  const placed = place(b, a, { stage: stageName, round: set.round, day, stated: !!given, state }), fit = x.mine ? { pick: b.get("application", x.mine.application)?.role } : r.kind === "submitted" ? receiptFor(x, placed) : newsFor(x, placed, stageName, ["interview", "case"].includes(r.kind));
  // An interview that is already planned for another day has moved, or one of the two dates is wrong.
  if (talk && r.day && fit.pick) { const app = b.where("application", "role", fit.pick)[0], planned = app ? stagesOf(b, app.id).filter((s) => s.stage === "interview" && s.state === "scheduled" && b.day(s) >= m.day && b.day(s) !== r.day && (!s.round || !r.round || s.round === r.round)) : []; if (planned.length === 1) return moved(x); }
  const wrong = unsure(x, fit, placed);
  if (wrong) return doubtful(x, wrong, set, placed);
  const rest = (application) => [...(r.also ? alsoTest(x, application) : r.kind === "submitted" ? early(x, application) : []), ...(r.kind === "case" && r.due ? [add("task", { name: `Finish the case study for ${firm.name}`, kind: "deadline", state: "open", level: "high", due_day: r.due, application, source })] : [])];
  if (fit.told) return { did: "already", what: `Already recorded for ${fit.told.name}`, seq: null };
  // One named receipt and one general one on the same day are about the same application.
  if (fit.same) return { did: "already", what: `Already recorded for ${fit.twice.name}`, seq: null };
  if (fit.twice) return outcome(await second(x, fit.twice, set));
  // Nothing is saved there yet. Only a receipt starts an application by itself. Any other news about
  // one that is not saved asks first, because a decision about an unknown application is weak evidence.
  if (fit.make && r.kind !== "submitted") return outcome(await tools.ask({ kind: "missing", level: "low", about: `mail|${m.key}`, prompt: `${firm.name} wrote on ${shortDate(m.day)}${r.role ? ` about ${clip(r.role, 120)}` : ""}: ${NEW[stageName]}. No application of yours is saved there. Add it?`, known: quote ?? `Subject: ${bareSubject(m.subject)}.`, choices: [{ say: "Yes, add it", changes: [...whole(x, set), ...rest("@app")] }, { say: "No, it is not about me", changes: [] }] }));
  // A test for a named role came first, and its question still waits. This receipt is the answer.
  if (fit.make && !r.role && !r.requisition) { const waits = await testBefore(x); if (waits) return outcome(await tools.send([...waits.changes, add("stage", { application: "@app", ...set }), waits.close])); }
  if (fit.make) return outcome(await tools.send([...whole(x, set), ...rest("@app")]));
  if (r.kind === "submitted" && fit.pick) {
    const app = b.where("application", "role", fit.pick)[0], sent = app ? stagesOf(b, app.id).filter((s) => RECEIPT.includes(s.stage) && s.state !== "canceled") : [], told = sent.find((s) => s.certainty !== "confirmed" && !s.mail), hit = placed.list.find((l) => l.role === fit.pick);
    // He, or an assistant, said he applied. The receipt proves it.
    const also = app ? rest(app.id) : [];
    if (told) return outcome(await tools.send([edit("stage", told, { certainty: "confirmed", mail: m.key, source }), ...fillIn(x)(hit), ...also]));
    // The text of the same email can name what its subject left out.
    if (sent.length && x.mine) also.unshift(...fillIn(x)({ role: fit.pick, facts: {} }));
    if (sent.length) return also.length ? outcome(await tools.send(also)) : { did: "already", what: `Already recorded for ${hit.name}`, seq: null };
  }
  return outcome(await stage(b, { ...a, text: set.note, pick: fit.pick, step: { certainty: "confirmed", mail: m.key, source, ...(time.at && { at: time.at }) }, more: (hit) => [...fillIn(x)(hit), ...rest(hit.application ?? "@app")], fresh: r.role ? whole(x, set) : null }, given, today, { ...tools, before: takenBack(db, stageName, tools.took) }));
}
// Why this email is not saved by itself, or null when nothing speaks against it.
function unsure(x, fit, placed) {
  const { b, r, firm } = x, decision = ["rejected", "offer", "selected"].includes(r.kind), facts = r.facts;
  if (x.mine) return null;
  if (r.doubt && (decision || r.kind === "submitted")) return r.doubt;
  if (!decision && r.kind !== "submitted") {
    // News about a role with no application means that one was sent and never saved.
    const app = fit.pick && b.where("application", "role", fit.pick)[0];
    return fit.pick && !app ? "That role is saved, but no application for it is." : null;
  }
  const own = (l) => ({ office: l.office, requisition: l.requisition, cycle: l.cycle, title: [l.name, l.team].filter(Boolean).join(" ") }), hit = fit.pick && placed.list.find((l) => l.role === fit.pick);
  if (hit) {
    const why = UNNAMED.test(hit.name) ? null : against(facts, own(hit), firm.name);
    if (why) return why;
    if (decision && !hit.application) return "That role is saved, but no application for it is.";
    // The email names something that only another open application has.
    const other = decision && placed.list.find((l) => l !== hit && l.application && l.sent && live(b.get("application", l.application)) && namesOther(facts, own(hit), own(l), firm.name));
    if (other) return `It also names what is saved for ${other.name}${other.office ? `, ${other.office}` : ""}.`;
  }
  // A number that belongs to a saved role, beside an office or a title that does not.
  if (fit.make || !hit) { const same = placed.list.find((l) => l.numbered), why = same && against({ ...facts, numbers: [] }, own(same), firm.name); if (why) return `Its job number is saved for ${same.name}${same.office ? `, ${same.office}` : ""}. ${why}`; }
  return null;
}
// The email says something that should not be saved without him. One question, with every answer that
// could be right, and nothing is changed until he picks one.
const SURE = { rejected: "Is this a rejection?", offer: "Is this a job offer?", selected: "Were you selected?", interview: "Is this an interview invitation?", case: "Is this a case study for you?", submitted: "Which application is this receipt for?" };
const CALL = { rejected: "Rejected", offer: "An offer", selected: "Selected", interview: "An interview", case: "A case study" };
async function doubtful(x, why, set, { list: all }) {
  const { b, m, r, quote, firm } = x, title = (l) => clip([l.name, l.office, l.requisition, l.active ? null : l.cycle].filter(Boolean).join(", "), 110), running = all.filter((l) => l.application && l.sent && live(b.get("application", l.application)));
  const step = (l) => ({ do: "add", type: "stage", set: { application: l.application, ...set } }), choices = [];
  if (r.kind === "submitted") {
    for (const l of running.slice(0, 5)) choices.push({ say: `The one saved: ${title(l)}`, changes: [] });
    choices.push({ say: clip(`A new application: ${[r.role ?? "role not named", r.office, r.requisition].filter(Boolean).join(", ")}`, 160), changes: whole(x, set, { sure: true }) });
  } else {
    // An earlier decision that this email takes back.
    if (r.back || r.kind === "rejected") for (const l of all.filter((l) => l.application)) for (const s of stagesOf(b, l.application).filter((s) => ["rejected", "expired"].includes(s.stage) && s.state !== "canceled" && Math.abs(gap(s.day, m.day)) <= 60).slice(0, 1)) if (r.back) choices.push({ say: clip(`Take back the rejection: ${title(l)}`, 160), changes: [{ do: "archive", type: "stage", id: s.id, version: s.version }] });
    for (const l of running.slice(0, 5)) choices.push({ say: `${CALL[r.kind]}: ${title(l)}`, changes: [step(l)] });
    if (r.kind === "rejected" && running.length > 1 && running.length < 6) choices.push({ say: `Rejected: all ${running.length} of them`, changes: running.map(step) });
    const only = all.filter((l) => l.role && !l.application && l.match !== "different").slice(0, 1);
    for (const l of only) choices.push({ say: `${CALL[r.kind]}, and I had applied: ${title(l)}`, changes: whole(x, set, { on: l.role }) });
    if ((r.role || r.requisition) && !only.length && !all.some((l) => l.match === "exact")) choices.push({ say: clip(`${CALL[r.kind]}: another application, not saved yet: ${[r.role, r.office, r.requisition].filter(Boolean).join(", ")}`, 160), changes: whole(x, set) });
  }
  return outcome(await x.at("", { none: r.kind === "submitted" ? "Something else" : "No, nothing changed" }).ask({ kind: "conflict", level: r.kind === "submitted" ? "normal" : "high", about: `mail|${m.key}`, prompt: clip(`${SURE[r.kind]} “${clip(bareSubject(m.subject), 180)}”, from ${firm.name}, ${shortDate(m.day)}.`, 400), known: [why, quote].filter(Boolean).join(" "), choices, application: running.length === 1 ? running[0].application : null }));
}
const clockSay = (t) => `${+t.slice(0, 2) % 12 || 12}:${t.slice(3)} ${+t.slice(0, 2) < 12 ? "AM" : "PM"}`;

// Two receipts for what looks like one role can be one application or two.
const second = (x, hit, set) => {
  const { m, r, firm } = x, name = r.role ?? hit.name;
  return x.at().ask({ kind: "conflict", level: "low", about: `mail|${m.key}`, prompt: `${firm.name} sent another receipt on ${shortDate(m.day)}${r.role ? ` for ${clip(name, 120)}` : ", without naming the role"}. Is it a second application?`, known: `One is already saved: ${hit.name}${hit.submitted ? `, submitted ${date(hit.submitted)}` : ""}.`,
    choices: [{ say: "No, it is the same one", changes: [] }, { say: "Yes, add it", changes: whole({ ...x, r: { ...r, role: r.role ? `${clip(r.role, 130)} (second application)` : null } }, set, { sure: true }) }] });
};

// Tests ---------------------------------------------------------------------------------------
const PARTS = [["questionnaire", /\bquestionnaire/i], ["video", /\bvideo|\brecorded\b|\bone-way/i], ["writing", /\bwriting|\bcase study|\bcover letter/i], ["behavioral", /\bbehaviou?ral/i], ["cognitive", /\bcognitive/i], ["connection", /\bconnection\b|\bto connect\b|\bscore sharing\b/i]];
const partsOf = (s) => new Set(PARTS.filter(([, re]) => re.test(s ?? "")).map(([k]) => k));
const LABEL = { HireVue: { video: "HireVue video", questionnaire: "HireVue questionnaire", "": "HireVue" }, Willo: { video: "Willo video", writing: "Willo writing task", "": "Willo" }, "Spark Hire": { "": "Spark Hire video" }, Suited: { connection: "Suited connection", "": "Suited" }, Criteria: { "": "Criteria tests" }, "Predictive Index": { behavioral: "Predictive Index, behavioral", cognitive: "Predictive Index, cognitive", "": "Predictive Index" } };
// What is known about this test already, and how a new one is saved.
function about(x) {
  const { b, m, r, zone, source, firm } = x, said = `${bareSubject(m.subject)}\n${r.also ?? r.why}`, parts = partsOf(said), here = firm ? new Set(family(b.all("firm"), [firm.id])) : null, shared = SHARED.includes(r.provider);
  const appsOf = (t) => b.where("assessment_use", "assessment", t.id).map((u) => b.get("application", u.application)).filter(Boolean), firmOf = (app) => b.get("role", app.role)?.firm;
  const mine = (t) => !here || (appsOf(t).length ? appsOf(t).some((app) => here.has(firmOf(app))) : firmsIn(t.name, b.all("firm")).some((f) => here.has(f.firm.id)));
  const alike = (t) => { const p = partsOf(t.name); return p.has("questionnaire") === parts.has("questionnaire") && (!r.provider || t.provider === r.provider || (here && !t.provider)) && (!p.size || !parts.size || [...parts].some((k) => p.has(k))); };
  // One that was due weeks ago, or whose applications are all over, is not what a new email is
  // about. One finished just now is.
  const known = b.all("assessment").filter((t) => mine(t) && alike(t) && !(t.due_day && gap(t.due_day, m.day) > 14)).sort((p, q) => q.id.localeCompare(p.id)), waiting = known.filter((t) => ["open", "unclear"].includes(t.state) && (!appsOf(t).length || appsOf(t).some(live)));
  const over = known.find((t) => !waiting.includes(t) && (t.done_day ? gap(t.done_day, m.day) <= (r.kind === "tested" ? 2 : 14) : t.due_day && t.due_day >= m.day));
  const soon = r.due ? { due_day: r.due, due_at: r.due_time && r.due_zone ? moment(r.due, r.due_time, r.due_zone) : null } : r.hours ? { due_day: localDay(new Date(+m.at + r.hours * 36e5), zone), due_at: new Date(+m.at + r.hours * 36e5).toISOString().slice(0, 19) + "Z" } : {};
  const names = LABEL[r.provider], form = ["questionnaire", "writing", "connection", "video", "behavioral", "cognitive"].find((k) => parts.has(k) && names?.[k]), label = names ? names[form ?? ""] ?? r.provider : r.provider ?? (parts.has("video") ? "Recorded video" : parts.has("writing") ? "Writing task" : "Online assessment");
  const create = () => {
    const earlier = shared ? b.all("assessment").filter((t) => t.provider === r.provider && t.state === "done" && t.done_day).sort((p, q) => q.done_day.localeCompare(p.done_day))[0] : null;
    const note = [soon.due_day ? null : "The email gives no deadline.", r.due && r.due_time && !r.due_zone ? `Due at ${clockSay(r.due_time)}, without a time zone.` : null, r.hours ? `${r.hours} hours from the email.` : null, earlier ? `You have a ${r.provider} result from ${date(earlier.done_day)}. Check whether it can be used again.` : null].filter(Boolean).join(" ") || null;
    return add("assessment", { name: clip(`${label}, ${firm.name}`, 120), provider: r.provider, state: "open", ...soon, note, source }, "test");
  };
  const steps = (app) => (app.startsWith("@") ? [] : stagesOf(b, app).filter((s) => s.state !== "canceled")), fact = { day: m.day, certainty: "confirmed", mail: m.key, source };
  // Some invitations also say that the application arrived.
  const arrived = (app) => (r.receipt && !steps(app).some((s) => RECEIPT.includes(s.stage)) ? [{ stage: "submitted", state: "done", ...fact }] : []), asked = (app) => (steps(app).some((s) => s.stage === "assessment" && (s.state !== "done" || Math.abs(gap(s.day, m.day)) <= 14)) ? [] : [{ stage: "assessment", state: "invited", ...fact }]);
  const link = (test, app) => (!test.startsWith("@") && b.where("assessment_use", "assessment", test).some((u) => u.application === app) ? [] : [add("assessment_use", { assessment: test, application: app })]);
  const joined = (test, app) => [...link(test, app), ...[...arrived(app), ...asked(app)].map((set) => add("stage", { application: app, ...set }))];
  return { parts, here, shared, appsOf, firmOf, known, waiting, over, soon, label, create, link, arrived, asked, joined };
}
// The invitation to a test can arrive a moment before the receipt. If its result counts for every
// application at the firm, it counts for the one this receipt starts too.
function early(x, application) {
  const { b, m, firm, source } = x;
  if (!firm || !application.startsWith("@")) return [];
  const here = new Set(family(b.all("firm"), [firm.id])), asked = (id) => { const app = b.get("application", id); return !!app && here.has(b.get("role", app.role)?.firm) && stagesOf(b, id).some((s) => s.stage === "assessment" && Math.abs(gap(s.day, m.day)) <= 3); };
  const test = b.all("assessment").find((t) => { if (t.state !== "open" || !SHARED.includes(t.provider)) return false; const uses = b.where("assessment_use", "assessment", t.id); return uses.length ? uses.some((u) => asked(u.application)) : firmsIn(t.name, b.all("firm")).some((f) => here.has(f.firm.id)); });
  return test ? [add("assessment_use", { assessment: test.id, application }), add("stage", { application, stage: "assessment", state: "invited", day: m.day, certainty: "confirmed", source })] : [];
}
// A test that a receipt mentions, saved together with the application.
function alsoTest(x, application) {
  const t = about(x), last = t.waiting.find((w) => t.appsOf(w).some((a) => a.id === application)) ?? t.waiting[0];
  return t.over ? [] : last && (t.shared || t.appsOf(last).some((a) => a.id === application)) ? t.joined(last.id, application) : [t.create(), ...t.joined("@test", application)];
}

async function tested(x) {
  const { b, m, r, quote, firm } = x, tools = x.at(), t = about(x), { waiting, over, soon, shared, here } = t, had = (one) => ({ did: "already", what: `Already recorded: ${one.name}`, seq: null });
  if (over && firm) return had(over);
  if (r.kind === "tested") {
    if (!waiting.length) return t.known.length ? had(t.known[0]) : firm ? unread(x) : NOTHING;
    // An application that still has another test to do is not past its tests yet.
    const busy = (id, one) => b.where("assessment_use", "application", id).some((u) => u.assessment !== one.id && ["open", "unclear"].includes(b.get("assessment", u.assessment)?.state));
    const finished = (one) => finish(b, "assessment", one.id, m.day).filter((c) => c.type !== "stage" || !busy(b.get("stage", c.id).application, one));
    // A receipt for one part does not finish a test that has two.
    const one = waiting.length === 1 && firm && [...partsOf(waiting[0].name)].every((k) => t.parts.has(k) || !t.parts.size) ? waiting[0] : null;
    if (one) return outcome(await tools.send(finished(one)));
    return outcome(await tools.ask({ kind: "finished", level: "high", about: `mail|${m.key}`, prompt: `Which test did you finish on ${shortDate(m.day)}? ${r.provider ?? "The email"} says one is complete.`, known: [`Subject: ${bareSubject(m.subject)}.`, quote, firm ? null : "It names no employer."].filter(Boolean).join(" "), choices: waiting.slice(0, 6).map((w) => ({ say: clip(w.name, 100), changes: finished(w) })) }));
  }

  const last = waiting[0];
  if (!firm) return waiting.length === 1 || over ? had(over ?? last) : unread(x);
  // Which applications it counts for: the one it names, or every open one when results are shared.
  const sent = b.all("role").filter((o) => here.has(o.firm)).map((o) => b.where("application", "role", o.id)[0]).filter((app) => app && live(app) && ["submitted", "assessment", "interview"].includes(app.status)), own = sent.filter((app) => t.firmOf(app) === firm.id);
  let apps = null, options = own.length ? own : sent, fresh = false, known = [];
  if (r.role || r.requisition) {
    const placed = place(b, { ...x.ask, stage: "assessment", day: m.day, state: "invited" }, { stage: "assessment", round: null, day: m.day, stated: true, state: "invited" }), fit = newsFor(x, placed, "assessment", true), app = fit.pick && b.where("application", "role", fit.pick)[0];
    // The email can also name a role that its receipt left out.
    if (app) [apps, known] = [[app], fillIn(x)(placed.list.find((l) => l.role === fit.pick))];
    else if (fit.make || fit.pick) [apps, fresh] = [[], { on: fit.pick }];
    else options = [...placed.near, ...placed.rest].filter((l) => l.application && l.sent).map((l) => b.get("application", l.application)).filter(live).filter((app, i, all) => all.indexOf(app) === i);
  } else apps = options.length === 1 || shared ? options : options.length ? null : [];
  // A role nobody has saved. A result that counts everywhere is linked to it as well.
  // The test and its deadline are kept at once. The application it proves is his to confirm, unless
  // the same email also says that the application arrived.
  if (fresh) {
    if (r.receipt && !fresh.on) { const test = last && shared ? last.id : "@test"; return outcome(await tools.send([...(test === "@test" ? [t.create()] : []), ...whole(x, [...t.arrived("@app"), ...t.asked("@app")], fresh), ...t.link(test, "@app")])); }
    let test = last, made = null;
    if (!test) { made = await tools.send([t.create()]); test = made.records?.find((o) => o.type === "assessment")?.record; if (!test) return outcome(made); } else test = test.id;
    const steps = [{ stage: "assessment", state: "invited", day: m.day, certainty: "confirmed", mail: m.key, source: x.source }], what = [r.role, r.office, r.requisition && `job ${r.requisition}`].filter(Boolean).join(", ") || "a role it does not name";
    const before = await receiptBefore(x);
    const asked = await x.at("-for").ask({ kind: "missing", level: "high", about: `mail|${m.key}`, prompt: clip(`${firm.name} sent a test on ${shortDate(m.day)} for ${what}. ${fresh.on ? "No application is saved for that role." : "No such application is saved."} Add it?`, 400), known: ["The test is saved with its deadline.", quote].filter(Boolean).join(" "), choices: [{ say: "Yes, add the application", changes: [...whole(x, [...before.map((e) => e.step), ...steps], fresh), ...t.link(test, "@app"), ...before.map((e) => e.close)] }, ...options.slice(0, 5).map((app) => ({ say: clip(`It is for ${b.get("role", app.role).name}`, 160), changes: t.joined(test, app.id) }))] });
    return { ...outcome(asked), did: made ? "saved" : "asked", what: made ? `${made.summary}. Asked about the application` : asked.asked, seq: made?.change ?? null };
  }
  // A reminder, or one more invitation to the same test. Only a stated date moves its deadline.
  if (last && (!apps?.length || shared || apps.every((app) => t.appsOf(last).some((o) => o.id === app.id)))) {
    const moved = soon.due_day && (!last.due_day || (r.due && (soon.due_day > last.due_day || (soon.due_day === last.due_day && soon.due_at && soon.due_at !== last.due_at))));
    const more = [...(moved ? [edit("assessment", last, soon)] : []), ...known, ...(apps ?? []).flatMap((app) => t.joined(last.id, app.id))];
    return more.length ? outcome(await tools.send(more)) : had(last);
  }
  // With nothing open at the firm, the test is still kept, with its deadline.
  if (apps) return outcome(await tools.send([t.create(), ...known, ...apps.flatMap((app) => t.joined("@test", app.id))]));
  // The deadline is saved at once. Only what the test is for has to wait for him.
  const made = await tools.send([t.create()]), test = made.records?.find((o) => o.type === "assessment")?.record;
  if (!test) return outcome(made);
  const title = (app) => { const o = b.get("role", app.role); return clip([o.name, o.office].filter(Boolean).join(", "), 120); };
  const asked = await x.at("-for").ask({ kind: "which_role", level: "high", about: `mail|${m.key}`, prompt: `Which ${firm.name} application is the ${t.label} of ${shortDate(m.day)} for?`, known: ["The test is saved. The email does not say which application it counts for.", quote].filter(Boolean).join(" "), choices: [...(options.length > 1 ? [{ say: "All of them", changes: options.slice(0, 12).flatMap((app) => t.joined(test, app.id)) }] : []), ...options.slice(0, 6).map((app) => ({ say: title(app), changes: t.joined(test, app.id) }))] });
  return { ...outcome(asked), did: "saved", what: `${made.summary}. Asked which application it is for`, seq: made.change };
}

// The firm takes silence as an answer. Only he knows whether that is right.
async function late(x) {
  const { b, m, r, source, quote, firm } = x, placed = place(b, { ...x.ask, stage: "expired" }, { stage: "expired", round: null, day: m.day, stated: true, state: "done" });
  const open = placed.list.filter((l) => l.sent && live(b.get("application", l.application)) && !apart(l)), fits = open.filter((l) => l.match !== "different"), apps = (fits.length ? fits : open).slice(0, 5);
  if (!apps.length) return NOTHING;
  const tests = (l) => b.where("assessment_use", "application", l.application).map((u) => b.get("assessment", u.assessment)).filter((t) => t && ["open", "unclear"].includes(t.state));
  return outcome(await x.at().ask({ kind: "finished", level: "high", about: `mail|${m.key}`, prompt: `Has ${firm.name} closed your application${apps.length === 1 ? ` for ${apps[0].name}` : ""}? Its email of ${shortDate(m.day)} says it takes you as no longer interested.`, known: quote, choices: [...apps.map((l) => ({ say: apps.length === 1 ? "Yes, close it" : `Yes, close ${clip(l.name, 100)}`, changes: [add("stage", { application: l.application, stage: "expired", day: m.day, state: "done", certainty: "confirmed", mail: m.key, source }), ...tests(l).map((t) => edit("assessment", t, { state: "expired" }))] })), { say: "No, it is still open", changes: [] }] }));
}

// An interview that was planned may be off, or on another day.
async function moved(x) {
  const { b, m, r, quote, firm } = x, here = new Set(family(b.all("firm"), [firm.id]));
  const steps = b.all("role").filter((o) => here.has(o.firm)).flatMap((o) => b.where("application", "role", o.id)).filter(live).flatMap((app) => stagesOf(b, app.id)).filter((s) => s.stage === "interview" && ["invited", "scheduled"].includes(s.state) && (s.state === "invited" || b.day(s) >= m.day));
  if (steps.length !== 1) return unread(x);
  const s = steps[0], what = say(s.round ?? "interview").toLowerCase();
  return outcome(await x.at().ask({ kind: "conflict", level: "high", about: `mail|${m.key}`, application: s.application, prompt: `Did your ${what} with ${firm.name}${s.state === "scheduled" ? ` on ${shortDate(b.day(s))}` : ""} change? An email of ${shortDate(m.day)} says so.`, known: quote, choices: [...(r.day ? [{ say: `It is now on ${date(r.day)}`, changes: [edit("stage", s, { state: "scheduled", day: r.day, at: r.time && r.zone ? moment(r.day, r.time, r.zone) : null })] }] : []), { say: "It is off for now", changes: [edit("stage", s, { state: "canceled" })] }, { say: "Nothing changed", changes: [] }] }));
}

// An email that is about an application of his, but in words these rules do not know, or whose text
// has not arrived. He or an assistant reads it. Nothing is guessed.
async function unread(x) {
  const { b, m, r, source, quote, firm } = x, subject = bareSubject(m.subject), from = firm?.name ?? r.firm_name ?? m.domain ?? "an unknown sender", about = `mail|${m.key}`;
  const same = plain(subject).length > 14 && b.all("question").find((q) => q.state === "open" && q.about !== about && plain(`${q.prompt} ${q.evidence ?? ""}`).includes(plain(subject)));
  if (same) return { did: "asked", what: same.prompt, seq: null, open: same.id };
  const here = firm ? new Set(family(b.all("firm"), [firm.id])) : new Set(), open = b.all("role").filter((o) => here.has(o.firm)).map((o) => ({ o, app: b.where("application", "role", o.id)[0] })).filter(({ app }) => app && live(app) && app.status !== "planned");
  const base = (app, stage, state = "done") => [add("stage", { application: app.id, stage, day: m.day, state, certainty: "confirmed", mail: m.key, source })], one = open.length === 1 ? open[0].app : null;
  const choices = one ? [{ say: "A rejection", changes: base(one, "rejected") }, { say: "An interview invitation", changes: base(one, "interview", "invited") }, { say: "A test to do", changes: base(one, "assessment", "invited") }] : open.length > 1 && open.length < 6 ? open.map(({ o, app }) => ({ say: `A rejection: ${clip([o.name, o.office].filter(Boolean).join(", "), 110)}`, changes: base(app, "rejected") })) : [];
  // A receipt from a firm that is not in the CRM yet can add it in one step.
  if (r.kind === "submitted" && !firm && r.firm_name) choices.unshift({ say: `Add ${clip(r.firm_name, 80)} and this application`, changes: [add("firm", { name: clip(r.firm_name, 120), source }, "firm"), ...whole(x, { stage: "submitted", day: m.day, state: "done", certainty: "confirmed", mail: m.key, source })] });
  const lines = m.lines.filter((l) => !/^(hi|dear|hello|best|thanks|thank you)\b/i.test(l)).slice(0, 3).map((l) => clip(l, 200)).join(" ");
  const got = await x.at("", { none: "Nothing to save" }).ask({ kind: "unread", level: /interview|assessment|offer|next steps?|update/i.test(subject) ? "high" : "normal", about, prompt: clip(`What does this email say? “${clip(subject, 200)}”, from ${from}, ${shortDate(m.day)}.`, 400), known: [m.blind ? "Only its subject has arrived." : quote ?? (lines && `It says: “${lines}”`), `Email key ${m.key}.`].filter(Boolean).join(" "), choices, application: one?.id });
  return { ...outcome(got), did: "asked", open: got.question };
}

// A message to or from someone he knows ---------------------------------------------------------
// A new subject is a fresh try, even when the last one was never answered. A follow-up continues it.
const next = (b, m, person) => { const n = nextMessage(b, person, m.day); return n.step === "follow_up" && !m.thread ? { ...n, step: "fresh", follows: null } : n; };
const ROUTE = { cold_email: "cold", named_email: "named", introduction: "introduction", event: "event", in_person: "event", mentor: "existing", existing: "existing", peer: "existing" };
async function letter(db, m, today, zone) {
  if (!m.way || !(m.person || m.stranger)) throw new Refusal("value", "Say who it was with, and which way it went.");
  const rows = await some(db, ["firm", "person", "cycle", "question", "attempt", "reply", "meeting", "meeting_person", "intro"], LIGHT);
  return reading(db, zone, rows, async (b) => {
    const subject = bareSubject(m.subject), source = clip(`Email, ${date(m.day)}: ${subject}`, 400), tools = desk(db, b, { who: "mail", today, request: `letter-${m.key}`, number: m.key, reason: `Source: ${clip(source, 200)}`, source, none: "Nobody I need to track" });
    try { return await (m.person ? known(db, b, m, subject, source, tools) : stranger(b, m, subject, source, tools)); }
    catch (e) { if (e instanceof Refusal && ["duplicate", "gone"].includes(e.code)) return { did: "already", what: e.message, seq: null }; throw e; }
  });
}
const had = (what) => ({ did: "already", what, seq: null });
// Outreach is a first message, a fresh try or a follow-up. "by" is how it came about.
const message = (b, m, subject, source, person, by, n) => add("attempt", { person, channel: "email", step: n.step, follows: n.follows, route: by, cycle: n.cycle, day: m.day, delivery: "sent", mail: m.key, subject: clip(subject, 200), source });
const heard = (b, m, subject, source, person, kind, attempt) => add("reply", { person, attempt, kind, day: m.day, mail: m.key, note: clip(subject, 300), source });

async function known(db, b, m, subject, source, { send, ask }) {
  const p = b.get("person", m.person);
  if (!p) return NOTHING;
  const sent = b.where("attempt", "person", p.id), got = b.where("reply", "person", p.id), spoken = `Already recorded: ${p.name}, ${shortDate(m.day)}`;
  if ([...sent, ...got].some((x) => x.mail === m.key)) return had(spoken);
  if (m.way !== "sent") {
    const kind = { reply: "personal", auto: "automatic", bounce: "bounce" }[m.way];
    if (got.some((x) => x.kind === kind && x.day === m.day)) return had(spoken);
    const last = [...sent].filter((x) => x.day <= m.day && x.channel === "email").sort((x, y) => x.day.localeCompare(y.day)).at(-1);
    // The subject says which message it answers. Without it, the answer counts for one only when no other fits.
    const own = plain(subject) ? (await chosen(db, [["attempt", "person = ?", p.id]])).attempt.filter((x) => x.day <= m.day && plain(bareSubject(x.subject)) === plain(subject)).sort((x, y) => x.day.localeCompare(y.day)).at(-1) : null, attempt = own?.id ?? (kind === "personal" ? answers(b, p.id, m.day) : last?.id ?? null);
    // The address he got an answer from works. One that bounced does not.
    const { contact } = m.address ? await chosen(db, [["contact", "kind = 'email' AND value = ?", m.address]]) : { contact: [] }, c = contact[0];
    const about = m.way === "bounce" ? (c && c.status !== "bounced" ? [edit("contact", c, { status: "bounced" })] : []) : m.way === "reply" && m.address && !c ? [add("contact", { person: p.id, kind: "email", value: m.address, status: "works" })] : [];
    return outcome(await send([heard(b, m, subject, source, p.id, kind, attempt), ...about]));
  }
  if (sent.some((x) => x.day === m.day && x.channel === "email" && !x.mail)) return had(spoken);
  // A thank-you note belongs to the chat it is for.
  const talk = m.thanks ? b.where("meeting_person", "person", p.id).map((w) => b.get("meeting", w.meeting)).filter((t) => t && t.state !== "canceled" && b.day(t) <= m.day && gap(b.day(t), m.day) <= 7).sort((x, y) => b.day(x).localeCompare(b.day(y))).at(-1) : null, thanked = talk && !talk.thanked ? [edit("meeting", talk, { thanked: true })] : [];
  // An answer inside a conversation is not outreach. It settles what was waiting for him.
  const theirs = got.filter((x) => x.kind === "personal" && x.day <= m.day);
  const met = !!(sent.length || got.length || p.origin === "interview" || b.where("meeting_person", "person", p.id).length);
  if (talk || m.answer || (m.thread && theirs.length) || (m.thanks && met)) {
    const changes = [...thanked, ...theirs.filter((x) => !x.settled && gap(x.day, m.day) <= 45).map((x) => edit("reply", x, { settled: true })), ...(m.day > (p.last_day ?? "") ? [edit("person", p, { last_day: m.day })] : [])];
    return changes.length ? outcome(await send(changes)) : had(spoken);
  }
  const n = next(b, m, p.id), route = m.how === "named" ? "named" : n.route ?? (m.how === "met" ? "event" : ROUTE[p.origin]), make = (by) => [message(b, m, subject, source, p.id, by, n)];
  // How a first message came about is never assumed. A wrong guess would credit cold outreach.
  if (!route) return outcome(await ask({ kind: "missing", about: `sent|${p.id}|${m.day}`, prompt: `How did your message to ${p.name} on ${shortDate(m.day)} come about?`, known: "Nothing saved says how it started.", person: p.id, choices: [["Cold", "cold"], ["I named someone we both know", "named"], ["Someone introduced us", "introduction"], ["We met at an event", "event"], ["I already knew them", "existing"]].map(([word, by]) => ({ say: word, changes: make(by) })) }));
  return outcome(await send(make(route)));
}

// A message whose reader is not certain, or not in the CRM yet. One tap adds them and the message.
async function stranger(b, m, subject, source, { ask }) {
  const { name, email, maybe } = m.stranger, sent = m.way === "sent", firms = b.all("firm"), here = [...new Set(firmsIn(subject, firms).filter((f) => !f.courier).map((f) => f.firm))], firm = b.get("firm", m.firm) ?? (here.length === 1 ? here[0] : null);
  if (b.all("attempt").some((x) => x.mail === m.key) || b.all("reply").some((x) => x.mail === m.key)) return had("Already recorded");
  const people = maybe.map((id) => b.get("person", id)).filter(Boolean), noted = sent && people.find((p) => b.where("attempt", "person", p.id).some((x) => x.day === m.day && x.channel === "email" && !x.mail));
  // He, or an assistant, already wrote this one down.
  if (noted) return had(`Already recorded: ${noted.name}, ${shortDate(m.day)}`);
  const full = name.split(" ").length > 1 ? name : `${name} (last name not saved)`;
  const wrote = (p) => (sent ? message(b, m, subject, source, p.id, m.how === "named" ? "named" : next(b, m, p.id).route ?? ROUTE[p.origin] ?? "unclear", next(b, m, p.id)) : heard(b, m, subject, source, p.id, "personal", answers(b, p.id, m.day)));
  const fresh = [add("person", { name: full, firm: firm?.id, origin: "unclear", strength: "prospect", contact: "open", source }, "p"), ...(email ? [add("contact", { person: "@p", kind: "email", value: email, status: "works" })] : []), sent ? message(b, m, subject, source, "@p", m.how === "named" ? "named" : "unclear", { step: "first", follows: null, cycle: mainCycle(b)?.id ?? null }) : heard(b, m, subject, source, "@p", "personal", null)];
  return outcome(await ask({ kind: "same_person", level: "low", about: `mail|${m.key}|who`, prompt: clip(sent ? `Who did you write to on ${shortDate(m.day)}? “${clip(subject, 200)}” starts with a greeting to ${name}.` : `${name} answered you on ${shortDate(m.day)}: “${clip(subject, 200)}”. Add them?`, 400), known: sent ? (people.length ? "The email does not say which one, or names no firm that fits." : "Nobody by that name is in the CRM.") : `${email ?? "The address"} is not in the CRM.`, choices: [...people.slice(0, 6).map((p) => ({ say: clip(`${p.name}, ${b.get("firm", p.firm)?.name ?? "no firm saved"}`, 160), changes: [wrote(p)] })), { say: clip(`Someone new: add ${name}${firm ? ` at ${firm.name}` : ""}`, 160), changes: fresh }] }));
}

export const mailLog = async (db) => (await db.prepare("SELECT body FROM kept WHERE name = 'mail'").first("body")) ?? "[]";
