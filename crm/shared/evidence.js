// Weighs what an email claims before anything is saved. shared/mail.js finds what an email seems to
// say. This decides whether that claim stands, whom and what it is about, and whether the whole email
// agrees with itself and with the application it would change.
//
// Closing an application by mistake, or recording an offer that is none, costs far more than one
// question too many. So a decision is saved only when nothing in the email speaks against it.
import { plain } from "./model.js";

// 1. Does the claim stand? -------------------------------------------------------------------
// A message that takes back, corrects or replaces an earlier one.
const TAKEN = /\b(in error|by mistake|by accident|erroneously|mistakenly|incorrectly|inadvertently)\b|\b(was|were|is) (a|an|our|the) (mistake|error)\b|\bcorrect(ion|ing|ed)\b|\b(technical|system|administrative|clerical|mail[- ]merge|human) (error|problem|issue|glitch|fault)\b|\b(disregard|ignore) (it|this|that|our|the|any|my)\b|\b(intended|meant) for (another|a different|someone|other)\b|\brecall(s|ed|ing)?\b(?! (that|when))|\bdoes not reflect (our|the|any|a) (\w+ )?(decision|status|outcome|view)\b|\bapolog(y|ies|i[sz]e) (from|for (the|our) (confusion|earlier|previous|error|mistake|mix-?up))/i;
// The application is still alive, whatever else is said.
const STILL = /\b(remains?|stays?) (\w+ )?(active|open|in (our|the) (system|running|pool)|under (review|consideration))\b|\b(is|are|you're) (still|currently|now|also|being) (\w+ )?(active|open|under (review|consideration)|in (the running|consideration|review)|being (reviewed|considered))\b|\b(is|are) under (active )?(review|consideration)\b|\bstill (reviewing|considering|evaluating|assessing|deciding|working through|in the running|being (reviewed|considered)|under (review|consideration))\b|\bcontinu(e|ing) to (review|consider|evaluate)\b|\b(have|has) not (yet )?(made|reached|reviewed|completed|finished|decided)\b|\bnot (yet )?made (a|any|our) (final )?decision\b|\bno (final )?decisions? (have|has) (yet )?been\b|\bnot ruled\b|\b(will|would) be (considered|reviewed) (again|in (january|february|march|april|may|june|july|august|september|october|november|december|our|the))\b|\bunder review\.?$/i;
const REOPENED = /\b(re-?consider(ing|ed)?|re-?open(ed|ing)?|re-?evaluat(e|ed|ing)|re-?instat(e|ed|ing))\b|\breview your application again\b|\b(place|spot|seat|position) (has )?(opened|become available)\b|\bchanged our (minds?|decision)\b/i;
// Neither yes nor no.
const WAITS = /\bwait(ing)?[- ]?list(ed)?\b|\b(short|reserve|priority) list\b|\bon hold\b|\bpaused\b|\bpausing\b|\bdefer(red|ring)?\b|\bin reserve\b|\bif a (place|spot|seat|position) (opens|becomes)\b/i;
// For now only. "Yet" and "until" leave the door open.
const NOT_NOW = /\byet\b|\buntil\b|\bso far\b|\bfor now\b|\b(first|this|current|earlier) (wave|batch|group of interviews)\b/i;
// Said before, or about something before.
const PAST = /\b(last|previous) (year|spring|fall|summer|autumn|winter|week|month|cycle|season|time|application|round of recruiting)\b|\bprevious(ly)?\b|\bearlier\b|\bprior\b|\bas you may (recall|remember|know)\b|\b(we|i) (told|wrote|informed|let you know|advised|notified)\b|\b(you|applicants|candidates) (asked about|(were|was) told|received (a|an|our|the) (e-?mail|message|note|letter))\b|\bour (note|e-?mail|message|letter|decision) (from|of|saying|that|dated)\b|\bwhich (said|read|stated)\b/i;
// About other people. "Many applicants were not selected" says nothing about him.
const OTHERS = /\b(applicants|candidates|members|students|people|others|they|some|many|most|friends?)\b[^.!?]{0,60}\b(were|was|are|have been|had been|received|did not)\b/i, YOU = /\b(you|your|yours|you've|you're)\b/i;
// A sentence that turns to other openings no longer speaks about this one.
const ELSEWHERE = /\b(future|other|another|similar|additional|upcoming) ([\w-]+ ){0,2}(roles?|positions?|openings?|opportunit\w+|programs?|cycles?|vacanc\w+)\b|\b(re-?apply|apply again|keep (you|your)|on file|encourage you|invite you to apply)\b/i;
const INVITED = /\b(would|'d) (like|love) to (invite|schedule|interview|set up|arrange)\b|\bpleased to invite you\b|\binvite you to (a|an|our|the|interview)\b[^.]{0,40}\binterview|\bhas been selected for\b|\bmoving forward\b(?<!not (be )?moving forward)[^.]{0,30}\bto the next\b/i;

// What stands in quotation marks, or behind an arrow, was said by someone else or before.
export const unquoted = (s) => (/^\s*>/.test(s) ? "" : s.replace(/"[^"]{12,}"/g, " ").replace(/"[^"]{12,}$/, " "));

// 2. Is it an offer of a job? -------------------------------------------------------------------
const JOB_OFFER = /\b(offer (of|for) (employment|an? (position|role|internship))|offer letter|employment (offer|agreement|contract)|letter of (offer|employment))\b|\boffer you (an?|the|our) (\w+[- ]){0,4}?(position|role|internship|job|(summer |full-time |investment banking )?(analyst|associate|intern))\b|\b(offer|have you) (to |you to )?join (us|our|the)\b[^.]{0,60}\b(analyst|associate|intern|class|team|firm)s?\b|\boffer to (you )?(join|work)\b[^.]{0,70}\b(analyst|associate|intern|class|team|firm|us)s?\b|\bjoin (us|our [\w -]{0,30}(team|group|class)) as (an?|our)\b|\b(salary|compensation|signing bonus|start date|base pay|stipend)\b/i;
const OTHER_OFFER = /\boffer(ing)? (you |to you )?(an? |the |our |some |complimentary |free |additional |more )*(invitation|event|chance|opportunity|support|help|assistance|time|extension|scholarship|registration|tour|visit|course|session|seat|ticket|discount|place (at|in|on)( our| the| an?)? ([\w-]+ ){0,3}(day|event|dinner|panel|conference|webinar|workshop|session|tour)|feedback|advice|mentor\w*|interview|coffee|call)\b|\boffer to (visit|attend|join (our|the|a|us (for|at)) ([\w-]+ ){0,4}(course|webinar|event|session|dinner|tour|day|panel|community|network)|acquire|buy|purchase)\b/i;
const NO_MORE = /\b(withdraw|withdrawing|withdrawn|rescind(ed|ing)?|retract(ed|ing)?|revok(e|ed|ing)|cancel(l?ed|l?ing)?)\b[^.]{0,50}\boffer\b|\boffer\b[^.]{0,60}\b(withdrawn|rescinded|retracted|revoked|expired|lapsed|no longer (stands|valid|available))\b/i;
export const offerTakenBack = (s) => NO_MORE.test(s);

// 3. What is it about? ---------------------------------------------------------------------------
const CITIES = ["New York", "San Francisco", "Los Angeles", "Chicago", "Charlotte", "Atlanta", "Boston", "Houston", "Dallas", "Seattle", "Miami", "Denver", "Minneapolis", "Philadelphia", "Washington", "Toronto", "London", "Hong Kong", "Singapore", "Menlo Park", "Palo Alto", "Nashville", "Detroit", "Milwaukee", "Cleveland", "Richmond", "Baltimore", "Austin", "Salt Lake City", "Stamford", "Greenwich", "Tampa", "Phoenix", "Pittsburgh", "Columbus", "Montreal", "Jersey City"];
const CITY = new RegExp(`\\b(${CITIES.join("|")}|NYC)\\b`, "g");
// Lines of business, the longer names first, so that "private banking" is never read as "banking".
const GROUPS = ["equity capital markets", "debt capital markets", "private wealth management", "private wealth", "wealth management", "asset management", "investment management", "private banking", "investment banking", "corporate banking", "commercial banking", "retail banking", "private credit", "private equity", "growth equity", "equity research", "credit research", "leveraged finance", "corporate finance", "public finance", "project finance", "structured finance", "sales and trading", "capital markets", "global markets", "direct lending", "special situations", "restructuring", "mergers and acquisitions", "real estate", "infrastructure", "technology", "healthcare", "energy", "industrials", "operations", "risk management", "compliance", "treasury", "quantitative research", "capital solutions", "tactical opportunities", "credit", "markets", "human resources", "legal"];
const GROUP = new RegExp(`\\b(${GROUPS.join("|")})\\b`, "g"), SHORT = [[/\b(s and t|sales trading)\b/g, "sales and trading"], [/\b(m and a|m a)\b/g, "mergers and acquisitions"], [/\becm\b/g, "equity capital markets"], [/\bdcm\b/g, "debt capital markets"], [/\blevfin\b/g, "leveraged finance"], [/\bibd?\b/g, "investment banking"], [/\bhealth care\b/g, "healthcare"]];
export const groupsIn = (s, not = "") => { let t = SHORT.reduce((x, [re, to]) => x.replace(re, to), plain(s)); if (not) t = t.replaceAll(plain(not), " "); return new Set(t.match(GROUP) ?? []); };
const officesIn = (s) => new Set([...String(s).matchAll(CITY)].map((m) => (m[1] === "NYC" ? "New York" : m[1])));
// A year counts when it names a class or a program, never when it is part of a date or a graduation.
const YEAR = /\b(?:summer|fall|spring|winter|autumn|for|our|the)(?: of)? (20[23]\d)\b|\b(20[23]\d) (?=(?:[A-Z][\w&-]* ){0,5}(?:summer|class|program|analyst|associate|intern|cohort|season|full-time|off-cycle|Summer|Class|Program|Analyst|Associate|Intern|Cohort|Full-Time))/gi;
const yearsIn = (s) => new Set([...String(s).replace(/\b(class of|graduat\w+( in)?( \w+)?) 20\d\d\b/gi, " ").replace(/\b[A-Z][a-z]+\.? \d{1,2},? 20\d\d\b/g, " ").matchAll(YEAR)].map((m) => m[1] ?? m[2]));
const NUMBER = /\b(?:req(?:uisition)?s?|job(?: ?(?:id|number|no\.?))?|posting|position (?:id|number))\b[\s.:#-]{0,4}((?:[A-Z]{0,4}[-_]?\d{4,12}(?:(?:,? (?:and|or|&) |, |\/)(?:req(?:uisition)?\.? ?)?)?)+)|\b((?:JR|REQ|R)[-_ ]?\d{4,12})\b|\b(\d{8,12})\b/gi;
export const numbersIn = (s) => new Set([...String(s).matchAll(NUMBER)].flatMap((m) => (m[1] ?? m[2] ?? m[3]).match(/[A-Z]{0,4}[-_ ]?\d{4,12}/gi) ?? []).map((x) => x.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(REQ|JOB|AND|OR)(?=\d)/, "")).filter((x) => !/^20[23]\d$/.test(x)));
const LEVELS = /\b(analyst|associate|vice president|full-time|off-cycle)s?\b/gi, levelsIn = (s) => new Set([...String(s).replace(/\bassociates?\b(?= (about|at|from|who|to|will)\b)/gi, " ").matchAll(LEVELS)].map((m) => m[1].toLowerCase()));

const some = (s) => s.size > 0, meet = (x, y) => [...x].some((v) => y.has(v)), join = (s) => [...s].join(" and "), KINDS = { numbers: "job number", offices: "office", years: "year", groups: "group" };
const read = (list, firm) => ({ numbers: new Set(list.flatMap((s) => [...numbersIn(s)])), offices: new Set(list.flatMap((s) => [...officesIn(s)])), years: new Set(list.flatMap((s) => [...yearsIn(s)])), groups: new Set(list.flatMap((s) => [...groupsIn(s, firm)])), levels: new Set(list.flatMap((s) => [...levelsIn(s)])) });

const TARGET = /\b(application|applied|applying|candidacy|position|role|requisition|req|job|program|class|internship|team|office|interest in)\b/i;
// "all" is the subject and the lines. "claim" is the sentence that carries the news.
export function weigh({ all, kind, claim, claims, firm, bulk, blind, domain, raw }) {
  const [subject, ...lines] = all, rest = all.filter((s) => s !== claim), here = all.filter((s) => !ELSEWHERE.test(s) || s === claim), out = { doubt: null, back: false };
  const doubt = (say, more) => { out.doubt ??= say; Object.assign(out, more); }, spoken = here.map(unquoted), find = (re, list = spoken) => list.find((s) => re.test(s));
  const decision = ["rejected", "offer", "selected"].includes(kind);
  if (decision) {
    const taken = find(TAKEN), again = find(REOPENED), still = find(STILL, spoken.filter((s) => !/\bno longer (under|being) consider/i.test(s))), waits = find(WAITS, all.map(unquoted));
    if (taken) doubt("It corrects or takes back an earlier message.", { back: true });
    else if (again) doubt("It says the application is being looked at again.", { back: true });
    if (kind === "rejected") {
      if (waits) doubt("It speaks of a waitlist or a hold, not a final no.");
      if (still) doubt("It also says an application is still open.");
      if (find(INVITED, spoken.filter((s) => s !== claim))) doubt("It turns something down and invites him in the same email.");
    }
    if (PAST.test(claim)) doubt("It may be talking about an earlier decision.");
    if (/^(fw|fwd)\s*:/i.test(raw ?? "")) doubt("It was forwarded, so the decision could be about someone else.");
    if (/^re\s*:/i.test(raw ?? "") && !lines.includes(claim)) doubt("Only the subject of a reply says so.");
  }
  if (kind === "offer") {
    if (!all.some((s) => JOB_OFFER.test(s) && !NO_MORE.test(s)) || OTHER_OFFER.test(claim)) doubt(blind ? "Only its subject has arrived." : "It does not clearly offer a job.");
    if (all.some(offerTakenBack)) doubt("It says an offer was withdrawn or has run out.");
  }
  // What it is about, from the sentence with the news, and from the subject and the lines about a role.
  const said = read([unquoted(claim)], firm), about = read([subject, ...lines.filter((s) => s !== claim && TARGET.test(s) && !ELSEWHERE.test(s))], firm), whole = read(here, firm);
  if (kind === "submitted" && lines.some((s) => NOT_NOW.test(s) && /\bnot (be )?(moving|proceeding|selected|chosen)\b/i.test(s))) doubt("It also says that something is not going ahead for now.");
  if (decision || kind === "submitted") {
    if (whole.numbers.size > 1) doubt(`It names more than one job number: ${join(whole.numbers)}.`, { several: true });
    for (const k of ["offices", "years", "groups"]) if (some(said[k]) && some(about[k]) && !meet(said[k], about[k])) doubt(`It names two different ${KINDS[k]}s: ${join(about[k])}, then ${join(said[k])}.`);
    if (kind !== "submitted" && (claims?.length ?? 0) > 1 && new Set(claims.map((s) => join(groupsIn(s, firm)) + join(officesIn(s)))).size > 1) doubt("It holds more than one decision.");
    if (kind === "submitted" && all.some((s) => /\b(your|received) applications\b|\bfollowing (positions|roles|jobs)\b/i.test(s))) doubt("It is a receipt for more than one application.", { several: true });
    if (kind === "rejected" && all.some((s) => /\b(any|all|both|none|either) of (them|your (\w+ )?applications|these|the)\b|\ball (of )?your applications\b/i.test(s))) doubt("It speaks of more than one application.", { several: true });
  }
  return { ...out, facts: { numbers: [...whole.numbers], offices: [...new Set([...said.offices, ...about.offices])], years: [...new Set([...said.years, ...about.years])], groups: [...new Set([...said.groups, ...about.groups])], levels: [...new Set([...said.levels, ...about.levels])] } };
}
// A sentence that sounds like a rejection and is none: for now only, or about other people.
export const notDecided = (s) => NOT_NOW.test(s) || (OTHERS.test(s) && !YOU.test(s.replace(/\bthat (they|the[ym]) (were|are|was)\b.*$/i, ""))) || !unquoted(s).trim();
export const standsOpen = (all) => all.some((s) => STILL.test(unquoted(s)) || REOPENED.test(s) || TAKEN.test(s) || WAITS.test(s));
export const waiting = (s) => WAITS.test(unquoted(s));
export const corrects = (all) => all.some((s) => TAKEN.test(unquoted(s)) || REOPENED.test(s));

// 4. Does it agree with the application it would change? ---------------------------------------------
// Returns why not, or null. A fact the application has no value for speaks neither for nor against it.
export function against(facts, { office, requisition, cycle, title }, firm) {
  if (!facts) return null;
  const has = { numbers: numbersIn(`req ${requisition ?? ""}`), offices: officesIn(office ?? ""), years: new Set(`${cycle ?? ""} ${title ?? ""}`.match(/\b20\d\d\b/g) ?? []), groups: groupsIn(title ?? "", firm) }, digits = (x) => x.replace(/\D/g, "").replace(/^0+/, "");
  const level = facts.levels?.filter((x) => ["analyst", "associate"].includes(x)) ?? [], mine = [...levelsIn(title ?? "")];
  if (level.length === 1 && mine.some((x) => ["analyst", "associate"].includes(x)) && !mine.includes(level[0])) return `The email is about an ${level[0]} role. The saved application is not.`;
  for (const k of ["numbers", "offices", "years", "groups"]) {
    const want = new Set(facts[k]);
    if (!some(want) || !some(has[k]) || meet(want, has[k])) continue;
    if (k === "numbers" && [...want].some((x) => [...has[k]].some((y) => digits(x) === digits(y)))) continue;
    // "Credit" and "private credit" can be one group. "Private banking" and "investment banking" cannot.
    if (k === "groups" && [...want].some((x) => [...has[k]].some((y) => ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)))) continue;
    return `The email says ${KINDS[k]} ${join(want)}. The saved application has ${join(has[k])}.`;
  }
  return null;
}
// Whether the email names something that only another application has.
export function namesOther(facts, picked, other, firm) {
  if (!facts) return false;
  const own = (x) => ({ numbers: numbersIn(`req ${x.requisition ?? ""}`), offices: officesIn(x.office ?? ""), groups: groupsIn(x.title ?? "", firm) }), a = own(picked), b = own(other);
  return ["numbers", "offices", "groups"].some((k) => facts[k].some((v) => b[k].has(v) && !a[k].has(v)));
}
