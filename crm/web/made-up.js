// Invented firms, people and roles. Nobody here is real. Every line is saved through
// the same rules as a real entry, so statuses, history and undo all behave normally.
import { memory } from "../shared/memory.js";
import { keyOf } from "../shared/prep-rules.js";
import { starter } from "../shared/starter.js";
import { shift } from "../shared/views.js";

const table = (s, keys) => s.trim().split("\n").map((line) => Object.fromEntries(line.split("|").map((v, i) => [keys[i], v.trim() || null])));
const FIRMS = table(`
nor|Northfold Securities|bank|1|4
pen|Penhallow & Co.|bank|1|3
wex|Wexcombe Group|bank|1|3
qui|Quillgate Partners|boutique|1
mar|Marrowstone Credit|credit|1
sal|Saltmarsh Capital|credit|2
hal|Halden Pike|boutique|2
jun|Juniper Rook|equity|2
tid|Tidewell Bank|bank|2|5
fer|Fernhill Bridge Program|program|2
cob|Cobbleway Lending|credit|3
lar|Larkmoor Advisors|boutique|3
osp|Osprey Ledger|bank|3`, ["key", "name", "kind", "tier", "cap"]);
const PEOPLE = table(`
maren|Maren Ashgrove|nor|Vice President|Leveraged Finance|New York|vp|named_email|You both ran track in high school|Training for the spring marathon. Prefers a call to email
teodor|Teodor Vance|nor|Analyst|Leveraged Finance|New York|analyst|cold_email|Same business school|Started in the same seat you are applying for
soren|Soren Blackwood|nor|Director|Equity Capital Markets|New York|director|cold_email||
ines|Ines Calloway|mar|Principal|Direct Lending|New York|director|introduction|Maren worked with her for four years|Asked for your view on software lending. Follow up with one page
ellis|Ellis Varga|mar|Analyst|Credit Research|San Francisco|analyst|cold_email||
talia|Talia Voss|mar|Associate|Direct Lending|New York|associate|cold_email||
dashiell|Dashiell Orr|qui|Associate|Restructuring|New York|associate|named_email|Finance club alumnus|Moved from law. Likes being asked how he made the switch
wrenna|Wrenna Holt|qui|Managing Director|Restructuring|New York|md|event|Met at the fall restructuring panel|
yara|Yara Pemberton|qui|Analyst|Mergers|San Francisco|analyst|cold_email|Same hometown|
cassian|Cassian Abara|pen|Associate|Investment Banking|New York|associate|named_email|Finance club alumnus|Runs first rounds this year
linnea|Linnea Park-Ames|pen|Analyst|Investment Banking|Chicago|analyst|cold_email||
osric|Osric Bellweather|pen|Campus Recruiter|Recruiting|New York|recruiter|event||
vesper|Vesper Lanning|pen|Vice President|Private Credit|New York|vp|cold_email||
tamsin|Tamsin Colebrook|sal|Vice President|Direct Lending|Charlotte|vp|named_email|Same fellowship|Has two spaniels. Grew up near Asheville
rafe|Rafe Lindqvist|sal|Analyst|Special Situations|New York|analyst|cold_email|Same business school|
malachi|Malachi Thornbury|sal|Director|Direct Lending|Charlotte|director|cold_email||
juno|Juno Merriweather|wex|Associate|Investment Banking|New York|associate|named_email|Same fellowship|
idris|Idris Fontaine|wex|Executive Director|Markets|New York|director|cold_email||
quentin|Quentin Marsden|wex|Vice President|Markets|New York|vp|cold_email||
calla|Calla Whitlock|cob|Principal|Credit|Atlanta|partner|named_email|Guest speaker in your credit class|Values short, direct updates
bram|Bram Ostrander|cob|Associate|Credit|Atlanta|associate|introduction||
petra|Petra Lowenthal|hal|Associate|Mergers|Houston|associate|cold_email||
rowan|Rowan Achterberg|hal|Analyst|Mergers|Houston|analyst|cold_email||
silas|Silas Kettering|jun|Associate|Private Equity|Boston|associate|named_email|Finance club alumnus|
isolde|Isolde Garrick|jun|Principal|Private Equity|Boston|partner|cold_email||
odette|Odette Kinsley|tid|Vice President|Leveraged Finance|Charlotte|vp|named_email|Same business school|Offered to read your resume
lorcan|Lorcan Reyes-Hart|tid|Analyst|Corporate Banking|Charlotte|analyst|cold_email||
emeric|Emeric Shawcross|tid|Associate|Corporate Banking|Charlotte|associate|cold_email||
mirela|Mirela Stanhope|osp|Associate|Debt Capital Markets|New York|associate|cold_email||
hollis|Hollis Greyfield|osp|Vice President|Debt Capital Markets|New York|vp|cold_email||
noor|Noor Castellane|lar|Associate|Advisory|Atlanta|associate|linkedin|Same business school|
perrin|Perrin Lockridge|lar|Vice President|Advisory|Atlanta|vp|cold_email||
august|August Finchley|fer|Program Director||Atlanta|other|program|Leads your cohort|
zadie|Zadie Winslow||Retired credit investor||Atlanta|other|mentor|Your mentor since freshman year|Call her before accepting anything`, ["key", "name", "firm", "title", "team", "office", "seniority", "origin", "connection", "remember"]);
const ROLES = table(`
lev|nor|Leveraged Finance Summer Analyst|Leveraged Finance|New York|NF-2201|3|3|2|yes
ecm|nor|Equity Capital Markets Summer Analyst|Equity Capital Markets|New York|NF-2207|2|2|2|yes
ibny|pen|Investment Banking Summer Analyst||New York|PC-118|3|3|2|yes
ibch|pen|Investment Banking Summer Analyst||Chicago|PC-119|3|2|2|yes
pcr|pen|Private Credit Summer Analyst|Private Credit|New York|PC-131|3|3|2|yes
mkt|wex|Markets Summer Analyst|Markets|New York|WX-40|1|2|1|yes
wib|wex|Investment Banking Summer Analyst||New York|WX-41|3|3|2|yes
rx|qui|Restructuring Summer Analyst|Restructuring|New York||3|3|3|yes
ma|qui|Mergers Summer Analyst|Mergers|San Francisco||2|2|3|yes
pc|mar|Private Credit Summer Analyst|Direct Lending|New York||3|3|2|yes
res|mar|Credit Research Summer Analyst|Credit Research|San Francisco||3|2|2|no|Open to master's students only
dl|sal|Direct Lending Summer Analyst|Direct Lending|Charlotte||3|2|2|yes
sit|sal|Special Situations Summer Analyst|Special Situations|New York||3|2|3|yes
hma|hal|Mergers Summer Analyst|Mergers|Houston||2|1|2|yes
pe|jun|Private Equity Summer Analyst|Private Equity|Boston||2|3|3|yes
corp|tid|Corporate Banking Summer Analyst|Corporate Banking|Charlotte|TB-9|2|1|1|yes
tlev|tid|Leveraged Finance Summer Analyst|Leveraged Finance|Charlotte|TB-12|3|2|2|yes
cr|cob|Credit Summer Analyst|Credit|Atlanta||3|1|1|yes
adv|lar|Advisory Summer Analyst|Advisory|Atlanta||1|1|1|yes
dcm|osp|Debt Capital Markets Summer Analyst|Debt Capital Markets|New York||2|1|1|unclear|The posting does not state a class year`, ["key", "firm", "name", "team", "office", "requisition", "fit", "value", "prep", "eligible", "why"]);
// role, kind, days from today, certainty, hour in UTC
const DATES = table(`
lev|deadline|3|confirmed|22
pc|deadline|9|confirmed|22
pcr|deadline|14|confirmed
tlev|opens|6|reported
ma|target|4|confirmed
dcm|deadline|25|estimated
res|deadline|18|confirmed`, ["role", "kind", "in", "certainty", "hour"]);
// days ago, who saved it, what happened
const DAYS = `
75|website|step|adv|submitted
74|website|sent|noor|first|cold
70|website|sent|maren|first|named
70|website|sent|teodor|first|cold
69|website|reply|maren|personal
66|website|chat|maren|email|Walked through her group. She likes candidates who can explain one deal simply. Said to apply early.
64|website|sent|ellis|first|cold
64|website|sent|petra|first|cold
63|website|reply|petra|personal
62|website|sent|calla|first|named
61|website|reply|calla|personal
60|website|step|cr|submitted
59|website|chat|calla|email|Talked about how a small lender decides. She asked for a one-page view on a borrower.
58|website|step|hma|submitted
56|website|chat|petra|email|Quick call about the Houston office and the first round.
55|website|sent|silas|first|named
54|website|sent|isolde|first|cold
54|mail|reply|isolde|bounce
53|website|step|pe|submitted
52|website|reply|silas|personal
50|website|sent|ellis|follow_up|cold
49|website|chat|silas|email|He was honest that they rarely take interns without a prior deal internship.
47|website|sent|cassian|first|named
46|website|reply|cassian|personal
45|chatgpt|step|hma|interview|first
44|website|chat|cassian|email|He runs first rounds. Expect one market question and one paper buyout.
43|website|sent|soren|first|cold
42|website|reply|soren|personal|Asked not to be contacted again
41|website|sent|dashiell|first|named
40|website|reply|dashiell|personal
38|chatgpt|step|hma|rejected
37|website|step|ecm|submitted
36|website|chat|dashiell|email|Explained how his team splits lender and company work.
35|website|sent|idris|first|cold
35|website|sent|quentin|first|cold
33|website|sent|odette|first|named
32|website|reply|odette|personal
31|website|step|wib|submitted
31|website|step|mkt|submitted
30|website|chat|odette|email|Offered to read the resume and to say when the posting opens.
29|website|sent|vesper|first|cold
28|mail|step|adv|withdrawn
27|website|step|rx|submitted
26|website|sent|tamsin|first|named
25|website|reply|tamsin|personal
24|mail|step|cr|interview|first
23|website|chat|ines|introduction|Maren introduced you. She wants one page on software lending.
22|website|chat|tamsin|email|Good talk about the Charlotte team. Take the direct lending role seriously.
21|website|step|dl|submitted
20|mail|step|wib|assessment
19|website|sent|malachi|first|cold
18|website|sent|juno|first|named
17|website|reply|juno|personal
16|website|sent|lorcan|first|cold
16|website|sent|emeric|first|cold
15|chatgpt|step|ecm|interview|first
14|website|sent|linnea|first|cold
14|mail|step|cr|interview|final
13|website|step|corp|submitted
12|website|step|ibny|submitted
12|website|step|ibch|submitted
12|mail|step|corp|receipt
11|website|sent|mirela|first|cold
10|mail|step|pe|rejected
9|website|sent|hollis|first|cold
9|website|sent|perrin|first|cold
8|website|step|rx|interview|first
7|website|sent|talia|first|cold
6|claude|step|ecm|interview|second
5|website|step|sit|submitted
5|website|sent|rafe|first|cold
4|mail|reply|rafe|personal|Happy to talk after the holidays
4|mail|step|mkt|assessment
3|website|sent|yara|first|cold
2|mail|reply|yara|personal|Free next week for a call
1|mail|step|cr|offer`.trim().split("\n").map((l) => l.split("|"));

export async function madeUp(today) {
  // Future dates land on weekdays, so the example week looks like a real one.
  const D = (n) => {
    const day = shift(today, n), at = new Date(day + "T12:00:00Z").getUTCDay();
    return n > 0 && at % 6 === 0 ? shift(day, at ? 2 : 1) : day;
  };
  const m = memory(), id = {}, at = (day, hour) => `${day}T${String(hour).padStart(2, "0")}:00:00Z`;
  const add = (type, set, as, more) => ({ do: "add", type, set, as, ...more });
  let n = 0;
  const save = async (ago, who, changes, reason, hour = 15) => {
    const got = await m.save({ request: `made-up-${String(++n).padStart(4, "0")}`, day: D(-ago), at: at(D(-ago), hour).replace(":00:00", `:${String((n * 7) % 60).padStart(2, "0")}:00`), who, owner: who !== "mail", bulk: changes.length > 60, changes, reason });
    Object.assign(id, got.names);
    return got;
  };
  const link = (key) => (key ? id[key] ?? "@" + key : null);
  await save(80, "setup", [add("cycle", { name: "Summer 2028", kind: "summer", active: 1 }, "now"), add("cycle", { name: "Summer 2027", kind: "summer", active: 0 }, "before"), ...FIRMS.map(({ key, ...f }) => add("firm", f, key))], "Made-up records");
  await save(80, "setup", PEOPLE.map(({ key, firm, ...p }) => add("person", { ...p, firm: link(firm), strength: "prospect", contact: "open" }, key)), "Made-up records");
  await save(80, "setup", [...PEOPLE.filter((p) => p.firm).map((p, i) => add("contact", { person: id[p.key], kind: "email", value: `${p.name.toLowerCase().replace(" ", ".")}@example.com`, status: i % 4 ? "unverified" : "works" })), ...PEOPLE.filter((p) => /business school|fellowship|club/.test(p.connection)).map((p) => add("tie", { person: id[p.key], name: /club/.test(p.connection) ? "Finance club" : /fellowship/.test(p.connection) ? "Fellowship" : "Business school", kind: /club/.test(p.connection) ? "club" : /fellowship/.test(p.connection) ? "program" : "school" }))], "Made-up records");
  await save(80, "setup", [...ROLES.map(({ key, firm, ...r }) => add("role", { ...r, firm: id[firm], cycle: id.now, kind: "job" }, key)), ...DATES.map((d) => add("role_date", { role: "@" + d.role, kind: d.kind, day: D(+d.in), certainty: d.certainty, at: d.hour && at(D(+d.in), d.hour), zone: d.hour && "America/New_York" }))], "Made-up records");
  await save(79, "website", [add("role", { firm: id.nor, cycle: id.before, name: "Sophomore Insight Program", kind: "job", office: "New York", eligible: "yes" }, "old"), add("application", { role: "@old", route: "cold" }, "a_old"), add("stage", { application: "@a_old", stage: "submitted", day: D(-330), state: "done", certainty: "confirmed" }), add("stage", { application: "@a_old", stage: "rejected", day: D(-300), state: "done", certainty: "confirmed" })]);
  await save(79, "website", [add("role", { firm: id.fer, name: "Winter cohort", kind: "program", office: "Atlanta", eligible: "yes" }, "cohort"), add("application", { role: "@cohort", route: "warm" }, "a_cohort"), add("stage", { application: "@a_cohort", stage: "registered", day: D(-79), state: "done", certainty: "confirmed" })]);
  await save(78, "website", [add("meeting", { name: "Mentor check-in", purpose: "mentoring", came_from: "existing", day: D(-78), state: "done", minutes: 45 }, "m0"), add("meeting_person", { meeting: "@m0", person: id.zadie })]);

  const warm = new Set(["lev", "rx", "dl", "ecm", "ibny", "cr", "corp"]), last = {};
  // The subject an invented email would have, written the way the email script notes it.
  const LETTER = { receipt: "We received your application", assessment: "Your next step: an online test", interview: "Invitation to interview", rejected: "An update on your application", withdrawn: "Your application was withdrawn", offer: "Your offer", bounce: "Undeliverable: A student with a question", personal: "Re: A student with a question" }, day0 = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const mailed = (ago, kind) => `Source: Email, ${day0.format(new Date(D(-ago) + "T12:00:00Z"))}: ${LETTER[kind]}`;
  for (const [ago, who, what, key, a, b] of DAYS) {
    const day = D(-ago), sure = { day, certainty: "confirmed", state: "done" };
    if (what === "step") {
      const step = { ...sure, stage: a, round: b, state: a === "assessment" && key === "mkt" ? "invited" : "done", mail: who === "mail" ? `made-up-mail-${ago}` : null };
      await save(ago, who, id["a_" + key] ? [add("stage", { application: id["a_" + key], ...step })] : [add("application", { role: id[key], route: warm.has(key) ? "warm" : "cold" }, "a_" + key), add("stage", { application: "@a_" + key, ...step })], who === "mail" ? mailed(ago, a) : null);
    } else if (what === "sent") {
      const got = await save(ago, who, [add("attempt", { person: id[key], cycle: id.now, channel: "email", step: a, route: b, day, delivery: "sent", follows: a === "follow_up" ? last[key] : null }, "last")]);
      last[key] = got.names.last;
    } else if (what === "reply") await save(ago, who, [add("reply", { person: id[key], attempt: last[key], kind: a, day, note: b })], who === "mail" ? mailed(ago, a) : null);
    else await save(ago, who, [add("meeting", { name: PEOPLE.find((p) => p.key === key).name, purpose: "networking", came_from: a, attempt: a === "email" ? last[key] : null, day, state: "done", minutes: 30 }, "m"), add("meeting_person", { meeting: "@m", person: id[key] }), add("note", { kind: "conversation", body: b, day, person: id[key], firm: link(PEOPLE.find((p) => p.key === key).firm), meeting: "@m" })]);
  }

  const row = (type, key) => m.rows()[type].find((r) => r.id === id[key]), edit = (key, set) => ({ do: "edit", type: "person", id: id[key], version: row("person", key).version, set });
  await save(4, "website", [edit("maren", { strength: "strong", next: "Tell her once the application is in", next_day: D(3) }), edit("calla", { strength: "strong", next: "Thank her, whatever you decide" }), edit("zadie", { strength: "strong", next: "Call about the Cobbleway offer", next_day: D(1) }), edit("august", { strength: "warm", last_day: D(-20) }), edit("soren", { contact: "stop" }), edit("bram", { strength: "responded", last_day: D(-24) }), edit("wrenna", { strength: "contacted", last_day: D(-34) }), edit("osric", { strength: "contacted", last_day: D(-40) })]);
  await save(4, "website", [
    add("intro", { giver: id.maren, other: id.ines, state: "made", day: D(-30), made_day: D(-25) }), add("intro", { giver: id.odette, other_name: "Her group head", state: "offered", day: D(-30) }), add("intro", { giver: id.calla, other: id.bram, state: "made", day: D(-40), made_day: D(-36) }),
    add("support", { person: id.maren, kind: "offered", note: "Said she would flag your application once it is in", day: D(-9) }), add("support", { person: id.tamsin, application: id.a_dl, kind: "flagged", day: D(-18) }),
    add("promise", { person: id.odette, who: "them", what: "Send comments on your resume", day: D(-12), follow_day: D(-1), state: "open" }), add("promise", { person: id.ines, who: "me", what: "Send one page on software lending", day: D(-23), follow_day: D(1), state: "open" }), add("promise", { person: id.maren, who: "them", what: "Flag your application to the team", day: D(-9), follow_day: D(5), state: "open" }),
    add("note", { kind: "asked", body: "How does the team decide which deals an intern sees?", day: D(-66), person: id.maren, firm: id.nor }), add("note", { kind: "advice", body: "Do not accept or decline anything on the first call. Ask for the date in writing.", day: D(-20), person: id.zadie }),
  ]);
  // The email about the test already put it on the list. The calendar adds its name and its deadline.
  const test = m.rows().assessment.find((t) => t.state === "open");
  await save(3, "claude", [
    add("stage", { application: id.a_rx, stage: "interview", round: "second", day: D(5), at: at(D(5), 16), state: "scheduled", certainty: "confirmed", note: "Two half-hour conversations" }), add("stage", { application: id.a_dl, stage: "interview", round: "first", day: D(5), at: at(D(5), 16).replace(":00:00Z", ":30:00Z"), state: "scheduled", certainty: "confirmed" }),
    add("meeting", { name: "Yara Pemberton", purpose: "networking", came_from: "email", attempt: last.yara, day: D(2), at: at(D(2), 20), minutes: 30, state: "scheduled" }, "m1"), add("meeting_person", { meeting: "@m1", person: id.yara }),
    { do: "edit", type: "assessment", id: test.id, version: test.version, set: { name: "Wexcombe numerical test", provider: "Example Tests", due_day: D(2), due_at: at(D(2), 22), reuse: 1, note: "The score counts for both Wexcombe applications" } },
    add("assessment", { name: "Wexcombe video questions", provider: "Example Video", state: "done", done_day: D(-17), good_until: D(150), reuse: 1 }, "video"), add("assessment_use", { assessment: "@video", application: id.a_wib }),
    add("assessment", { name: "Halden Pike numerical test", provider: "Example Tests", state: "done", done_day: D(-52), reuse: 1 }, "older"), add("assessment_use", { assessment: "@older", application: id.a_hma }),
    add("assessment", { name: "Tidewell written task", state: "unclear", due_day: D(-6) }, "task"), add("assessment_use", { assessment: "@task", application: id.a_corp }),
  ], "Source: made-up calendar");
  // An email in words the rules do not know. It waits to be read, and nothing is guessed.
  await save(2, "mail", [add("question", { kind: "unread", prompt: `What does this email say? “A note about your candidacy”, from Saltmarsh Capital, ${day0.format(new Date(D(-2) + "T12:00:00Z")).split(",")[0]}.`, evidence: "It says: “Thank you for your patience while our team completes its review.”", level: "normal", state: "open", topic: "recruiting", application: id.a_sit }, null, { about: "mail|made-up-unread", choices: [{ say: "A rejection", changes: [add("stage", { application: id.a_sit, stage: "rejected", day: D(-2), state: "done", certainty: "confirmed" })] }, { say: "An interview invitation", changes: [add("stage", { application: id.a_sit, stage: "interview", day: D(-2), state: "invited", certainty: "confirmed" })] }, { say: "A test to do", changes: [add("stage", { application: id.a_sit, stage: "assessment", day: D(-2), state: "invited", certainty: "confirmed" })] }, { say: "Nothing to save", changes: [] }] })], mailed(2, "receipt").replace(LETTER.receipt, "A note about your candidacy"));
  await save(2, "website", [
    add("task", { name: "Finish the Marrowstone cover letter", due_day: D(4), kind: "follow_up", state: "open", level: "high", role: id.pc, firm: id.mar }), add("task", { name: "Check whether Osprey Ledger takes sophomores", due_day: D(6), kind: "follow_up", state: "open", level: "normal", role: id.dcm }),
    add("task", { name: "Upload the new transcript to two portals", due_day: D(1), kind: "portal", state: "open", level: "normal" }), add("task", { name: "Book the train to New York", due_day: D(3), kind: "reminder", state: "open", level: "low" }),
  ]);
  await save(1, "chatgpt", [add("question", { kind: "which_role", prompt: "Which Penhallow application moved to a first round?", detail: "The made-up email says “Investment Banking Summer Analyst” and names no office.", state: "open" }, null, { choices: [["New York", "ibny"], ["Chicago", "ibch"]].map(([w, k]) => ({ say: w, changes: [add("stage", { application: id["a_" + k], stage: "interview", round: "first", day: D(8), state: "scheduled", certainty: "reported" })] })).concat({ say: "Neither", changes: [] }) })], "Source: made-up email");
  // What people pointed him to, what to raise next time, and programs kept apart from jobs.
  const firm = (key, set) => ({ do: "edit", type: "firm", id: id[key], version: 1, set });
  await save(1, "website", [
    add("intro", { giver: id.wrenna, other: id.dashiell, state: "named", day: D(-44), note: "Said to use her name" }), add("intro", { giver: id.silas, other_name: "A former colleague in Boston", state: "asked", day: D(-20) }),
    add("job", { person: id.tamsin, firm: id.nor, title: "Leveraged Finance Analyst" }), add("job", { person: id.calla, firm_name: "Quillgate Partners", title: "Restructuring Associate" }),
    add("note", { kind: "next", body: "Tell her how the Wexcombe test went, and ask what surprised her in her first year", day: D(-5), person: id.maren }), add("note", { kind: "personal", body: "Her sister is a pilot", day: D(-22), person: id.tamsin }), add("note", { kind: "next", body: "Ask how the Charlotte team splits origination and underwriting", day: D(-22), person: id.tamsin }),
    firm("nor", { why: "Your first choice for leveraged finance", offices: "New York, Charlotte", groups: "Leveraged Finance", target: 4 }), firm("pen", { why: "Two applications there already", target: 3 }),
    add("role", { firm: id.fer, name: "Winter credit conference", kind: "event", office: "Atlanta", eligible: "yes", cycle: id.now, seen_day: D(-3) }, "conf"), add("role_date", { role: "@conf", kind: "event", day: D(9), certainty: "confirmed" }), add("application", { role: "@conf", route: "warm" }, "a_conf"), add("stage", { application: "@a_conf", stage: "selected", day: D(-6), state: "done", certainty: "confirmed" }),
    add("question", { kind: "origin", prompt: "How did you first get in touch with Osric Bellweather?", evidence: "His record says an event, and names no event.", level: "low", topic: "recruiting", state: "open", person: id.osric, snooze_day: D(6) }, null, { choices: [{ say: "At a campus event", changes: [] }, { say: "By email", changes: [] }] }),
    add("proof", { ref: "made-up-1", kind: "message", label: "Reply from Maren Ashgrove", day: D(-69), body: "She answered the first email the next morning and offered a call that week.", person: id.maren, firm: id.nor }), add("proof", { ref: "made-up-2", kind: "row", label: "Old tracker row", day: D(-75), body: "Leveraged Finance Summer Analyst, New York. Marked as a first choice.", role: id.lev, firm: id.nor }),
  ]);
  // What keeps a relationship going: how often, what is new with them, his own news, and how he writes.
  await save(1, "website", [
    add("keep", { person: id.zadie, circle: "mentor", every: "w4", why: "She has read every draft that mattered" }), add("keep", { person: id.maren, circle: "advocate" }), add("keep", { person: id.calla, circle: "professor", every: "w6" }), add("keep", { person: id.august, circle: "campus", every: "w12" }),
    add("keep", { person: id.petra, circle: "contact", not_before: D(38), wait: "On leave until the new year" }), add("keep", { person: id.silas, circle: "alum", every: "news" }),
    add("moment", { person: id.tamsin, kind: "deal", what: "Her team financed a chain of animal clinics", day: D(-3), url: "https://example.com/saltmarsh/clinics", certainty: "confirmed" }), add("moment", { person: id.dashiell, kind: "promoted", what: "Starts as a vice president", day: D(12), certainty: "reported" }),
    add("moment", { firm: id.qui, kind: "firm", what: "Quillgate opened an office in Atlanta", day: D(-9), url: "https://example.com/quillgate/atlanta", certainty: "confirmed" }), add("moment", { person: id.zadie, kind: "date", what: "Zadie’s birthday", day: D(20), yearly: 1, certainty: "confirmed" }), add("moment", { person: id.cassian, kind: "personal", what: "Ran his first half marathon", day: D(-40), certainty: "reported", spent: 1 }),
    add("milestone", { name: "Elected treasurer of the credit club", day: D(-6), line: "I was just elected treasurer of our credit club. Your advice to pick one thing and stay with it is a big part of why.", state: "open" }, "treasurer"), add("told", { milestone: "@treasurer", person: id.zadie, state: "told", day: D(-5) }), add("told", { milestone: "@treasurer", person: id.august, state: "skip", day: D(-5) }),
    ...[["Length", "Keep a first email under 90 words.", "If it runs over, cut what is about you first."], ["Opening line", "Start with why you chose this person.", "Name one thing from their work or your last talk. Skip lines about hoping they are well."], ["The ask", "Ask for one small thing.", "Fifteen minutes and two times that suit you. Never ask for a job in a first email."], ["Subject", "Say who you are and what connects you.", "Use new words each time you write to the same person."], ["Thank-you", "Send it the same day, with one thing you will do because of the talk.", null], ["Tone", "Write the way you speak. Read it aloud before you send it.", null]].map(([name, rule, how], i) => add("style", { name, rule, how, place: i + 1 })),
  ]);
  await prepare();
  return m;

  // Interview preparation: two coming interviews, three that took place, practice, stories and a case.
  async function prepare() {
    await save(46, "setup", starter(undefined, keyOf), "The interview topics and the starter questions");
    const step = (key, round) => m.rows().stage.find((r) => r.application === id["a_" + key] && r.stage === "interview" && r.round === round && r.state === "done"), src = { source: "Made-up debrief" };
    const round = (key, which, set, as) => { const st = step(key, which); return add("round", { stage: st.id, application: st.application, format: "video", ...src, ...set }, as); };
    const asked = (key, which, on, drill, { as, ...set }) => add("answer", { drill, round: "@" + on, day: step(key, which).day, wording: "paraphrased", help: "alone", certainty: "reported", ...src, ...set }, as);
    await save(44, "chatgpt", [
      round("hma", "first", { record: "notes", minutes: 30, covered: "A paper buyout, one market question and why Houston.", felt: "poor", felt_note: "I lost the thread on the buyout.", learned: "Write the sources and uses first, then talk.", gaps: "The exact numbers in the buyout were not written down." }, "hma1"),
      asked("hma", "first", "hma1", id.q_18, { turn: 1, words: "A quick paper buyout with five years of paydown", result: "missed", as: "x1" }), asked("hma", "first", "hma1", id.q_41, { turn: 2, words: "One deal you followed, and why", result: "good", as: "x2" }),
      add("mistake", { what: "Took the debt off the exit value twice in a buyout", kind: "calculation", also: "speed", topic: id.t_lbo, drill: id.q_18, severity: 3, basis: "reported", day: D(-45), state: "open", ...src, next: "Two paper buyouts with the sources and uses written first" }, "slow"), add("slip", { mistake: "@slow", answer: "@x1" }),
    ], "Source: made-up chat");
    await save(14, "website", [round("ecm", "first", { record: "memory", minutes: 25, covered: "Résumé, teamwork, and what drives an offering’s price.", felt: "good" }, "ecm1"), asked("ecm", "first", "ecm1", id.q_52, { turn: 1, words: "Walk me through your résumé", result: "strong", wording: "exact" })]);
    await save(8, "claude", [
      round("rx", "first", { record: "transcript", minutes: 40, covered: "Accounting links, an impairment, and what a company can do about a loan it cannot repay.", felt: "mixed", learned: "Say the tax assumption before any number.", ref: "transcript|made-up" }, "rx1"),
      asked("rx", "first", "rx1", id.q_1, { turn: 1, words: "Walk me through a write-down", result: "partly", said: "Took it through the income statement, then stopped at cash flow.", fix: "It is not cash, so it is added back, and cash does not change.", as: "x3" }), asked("rx", "first", "rx1", id.q_37, { turn: 2, words: "What can a company do about a loan it cannot repay?", result: "good" }),
      add("review", { round: "@rx1", grader: "interviewer", day: D(-8), note: "Slow down, and say your tax assumption first.", stands: "yes", certainty: "confirmed", ...src }), add("review", { round: "@rx1", grader: "claude", day: D(-8), note: "Clear on the options a stressed company has. The accounting stopped halfway.", stands: "yes", certainty: "inferred", ...src }),
      add("mistake", { what: "Stopped an impairment at the income statement", kind: "incomplete", also: "concept", topic: id.t_impairment, drill: id.q_1, severity: 3, basis: "confirmed", day: D(-8), state: "open", fix: "Add the write-down back in cash flow, then lower the asset and equity by the same amount.", ...src }, "half"), add("slip", { mistake: "@half", answer: "@x3" }),
      add("mistake", { what: "May not know what a covenant tests and when", kind: "knowledge", topic: id.t_covenants, severity: 2, basis: "possible", day: D(-8), state: "open", ...src }, "maybe"),
    ], "Source: made-up transcript");
    const sit = (ago, who, kind, format, application, list, note) => save(ago, who, [add("session", { kind, format, state: "done", day: D(-ago), minutes: 15, partner: who === "website" ? "alone" : who, application: application ? id["a_" + application] : null, rubric: "guide-1", note, ...src }, "sat"), ...list.flatMap(([q, score, help = "alone", words, marks = {}], i) => [add("answer", { drill: id["q_" + q], session: "@sat", day: D(-ago), turn: i + 1, help, certainty: "reported", ...src }, "n" + i), add("review", { answer: "@n" + i, grader: who === "website" ? "me" : who, rubric: "guide-1", score, ...marks, day: D(-ago), note: words, stands: "yes", certainty: "reported", ...src })])], "Source: made-up practice");
    const full = (a, b, c, d, e) => ({ technical: a, reasoning: b, structure: c, communication: d, judgment: e });
    await sit(30, "website", "practice", "drill", null, [[17, 2], [0, 2], [9, 1]]);
    await sit(20, "claude", "mock", "technical", null, [[0, 3, "alone", "Right, a little slow on equity", full(3, 3, 3, 2, 2)], [9, 2, "hint", "Needed a nudge on net debt", full(2, 2, 3, 3, 2)], [17, 3, "alone", "Clear, and the three drivers were right", full(3, 3, 4, 3, 3)], [18, 1, "alone", "Counted the debt twice again", full(1, 1, 2, 3, 2)]], "Good structure. Numbers under pressure are the weak spot.");
    await sit(10, "chatgpt", "practice", "credit_case", "dl", [[20, 4, "alone", "Quick and right"], [22, 2, "alone", "Found the limit, but did not test it"], [26, 1, "alone", "Cut every number by 10% and named no event"]], "Debt sizing is close. The downside needs a story behind it.");
    await sit(4, "claude", "mock", "mixed", "rx", [[0, 4, "alone", "Clean", full(4, 4, 4, 3, 3)], [2, 3, "alone", "Got the deferred tax", full(3, 3, 3, 3, 3)], [24, 3, "alone", "Good, with who wants which"], [57, 3, "alone", "A real disagreement, told in 90 seconds", full(null, 3, 4, 4, 3)]], "Much steadier on accounting than in the first round.");
    await sit(1, "website", "practice", "drill", "dl", [[20, 4], [25, 3], [33, 3]]);
    await save(1, "website", [{ do: "edit", type: "mistake", id: id.maybe, version: 1, set: { state: "settled" } }], "Source: made-up practice", 5);
    await save(1, "claude", [
      add("process", { application: id.a_dl, track: "credit", format: "First round by video, 30 minutes, with one short case.", next: "The date is set. Who will interview you is not known.", focus: "Name the event before you touch the numbers\nSize a loan on cash after capex", ask: "What did your last difficult borrower teach you?\nHow do you split origination and underwriting in Charlotte?", avoid: "Tamsin already explained how the Charlotte team is set up", checked_day: D(-1), ...src }),
      add("process", { application: id.a_rx, track: "restructuring", format: "Two half-hour conversations.", next: "Second round, two bankers.", focus: "A write-down through all three statements\nWhat a company can do outside court", checked_day: D(-1), ...src }),
      add("fact", { firm: id.sal, kind: "overview", body: "Lends to family-owned companies in the Southeast, usually as the only lender.", url: "https://example.com/saltmarsh/about", checked_day: D(-1), certainty: "confirmed" }), add("fact", { firm: id.sal, kind: "news", body: "Closed a loan to a regional packaging company and kept all of it.", url: "https://example.com/saltmarsh/news", day: D(-16), checked_day: D(-1), certainty: "confirmed" }), add("fact", { firm: id.qui, kind: "deal", body: "Advised a retailer that swapped its notes outside court.", url: "https://example.com/quillgate/deal", day: D(-60), checked_day: D(-40), certainty: "confirmed" }),
      add("story", { name: "The budget nobody could read", place: "Student credit club", period: "Last spring", situation: "Our club tracked its budget in four files, and no two agreed.", task: "Give the board one number it could trust before the spring vote.", actions: "Rebuilt it as one sheet, checked every line with the two treasurers, and wrote a one-page guide.", result: "The board approved the budget in one meeting. The year before it took three.", lessons: "Ask who will use it before you build it.", numbers: "Three meetings the year before, one that spring, from the minutes.", brief: "Our club had four budget files that never agreed. I rebuilt them as one sheet, checked it line by line with both treasurers, and the board approved it in one meeting instead of three.", state: "ready", evidence: "Board minutes and the shared sheet", fits: "Credit, operations", ...src }, "s1"), add("story_topic", { story: "@s1", topic: id.t_process, fit: 3 }), add("story_topic", { story: "@s1", topic: id.t_attention, fit: 2 }),
      add("story", { name: "Two views on one borrower", place: "Bridge program", situation: "A teammate wanted to lend, and I did not.", actions: "Asked for the one number that would change each of our minds, and we both looked for it.", result: "We lent less, with a covenant.", confirm: "How large the loan in the exercise was.", state: "needs_facts", evidence: "Your own account", ...src }, "s2"), add("story_topic", { story: "@s2", topic: id.t_conflict, fit: 3 }),
      add("casework", { name: "Lend to a regional packaging company", kind: "credit", origin: "club", day: D(-50), task: "Decide whether to lend, and on what terms.", part: "The downside case and the terms. A teammate built the model.", advice: "Lend at 3.5 times, not the 4.5 times that was asked for.", risks: "One customer was a third of sales.", lessons: "The customer, not the leverage, was the real risk.", outcome: "The panel agreed", ...src }),
      add("assignment", { name: "Read one credit agreement’s covenant section", kind: "study", topic: id.t_covenants, due_day: D(3), minutes: 40, state: "open", why: "Covenants come up in both interviews", ...src }),
      add("session", { kind: "mock", format: "credit_case", state: "planned", day: D(1), minutes: 30, partner: "claude", application: id.a_dl, plan: [36, 26, 28, 24].map((q) => id["q_" + q]).join(", "), rubric: "guide-1", ...src }),
    ], "Source: made-up chat");
    const last_answer = m.rows().answer.find((r) => r.drill === id.q_18 && r.session);
    await save(20, "claude", [add("slip", { mistake: id.slow, answer: last_answer.id })], "Source: made-up practice", 16);
  }
}
