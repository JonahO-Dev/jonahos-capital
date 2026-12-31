// What one recruiting email says. The Google side sends the subject and the few lines that could
// matter, never the whole email. This decides what happened, for which role at which firm, and says
// so when it cannot tell. It only reads. The usual rules decide what, if anything, is saved.
import { plain } from "./model.js";
import { matchFirms, namesOf, shift } from "./views.js";
import { corrects, notDecided, offerTakenBack, standsOpen, unquoted, waiting, weigh } from "./evidence.js";

// What the Google side looks for. It asks for this on every run, so better rules never need a new
// script there.
export const LOOK = {
  lines: 12, size: 2200,
  // An email is only opened when its subject or its first lines mention something like this.
  gate: "applica|\\bappl(y|ied|ying)\\b|candida|interview|phone (screen|call)|assessment|\\b(online|aptitude|reasoning|skills|coding|written|modell?ing) test|take a test|you (have been|were|are) (selected|accepted|chosen)|hiring|assignment|a task awaits|invitation to connect|hirevue|pymetrics|\\bsuited\\b|super ?day|internship|\\bintern\\b|summer (analyst|associate)|your (interest|submission|resume)|recruit|\\boffer\\b|questionnaire|case study|next steps?|\\bround\\b|acceptance|congratulations|you're in\\b",
  about: "\\bappl(y|ied|ying|ication)|candida|your interest|\\bresults?\\b|submitted|received your|(not|n't) (align|match|meet|fit)|determined|\\bhold\\b|\\bposition|\\broles?\\b|\\bopening\\b|opportunit|\\bintern(ship)?s?\\b|\\bprogram|interview|assessment|hirevue|pymetrics|questionnaire|aptitude|case study|\\boffer|next (step|round|stage)|unfortunately|regret|sorry|decided|unable|\\bcannot\\b|(other|another|different) (candidate|applicant|direction)|(mov|go|proceed|tak)(e|ing|ed)? (it |you |your \\w+ )?(any )?(forward|further|ahead)|not (be )?(moving|proceeding|taking|filling|able|among)|\\bfilled\\b|selected|chosen|accepted|shortlist|successful|impressed|stood out|\\bwelcome you|\\bschedule for\\b|\\bcall with (our|the|one|two|me)\\b|\\binvit|congratulations|super ?day|\\bround\\b|confirmed? (for|your)|\\b(date|time|when)(/time)?\\b ?:|\\bdue\\b|deadline|\\bcomplet|\\bbooked\\b|reschedul|postpon|cancel|disregard|\\bassignment|invited you|\\btests?\\b|phone (screen|call)|\\bcohort\\b|(by|before|until|on|than) (\\w+day,? )?((january|february|march|april|may|june|july|august|september|october|november|december)\\b|(jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\b\\.? \\d|\\d{1,2}(st|nd|rd|th)? (january|february|march|april|may|june|july|august|september|october|november|december)\\b|\\d{1,2}/\\d{1,2})|within (the next )?\\w+ (hours|(calendar |business )?days)|in error|mistake|\\bcorrect(ion|ing)\\b|apolog|\\brecall|(intended|meant) for|disregard|does not reflect|re-?consider|re-?open|still (being |under |in |review|consider)|under (review|consideration)|\\bremains?\\b|wait(ing)?[- ]?list|short list|\\bpaused?\\b|\\bdefer|\\bdecisions?\\b|rescind|withdr[ae]w|\\brevok|retract",
  sign: "recruit|talent|\\bcareers?\\b|\\bcampus\\b|human (resources|capital)",
  drop: "do(n't| not) (often get email|reply)|privacy|unsubscribe|all rights reserved|equal opportunity|accommodation|this (e-?mail|message) (was|is|box|and)|not monitored|confidential|terms of (use|service)|\\bview (in|this)\\b|job alert|learn why this is important|classification: |follow us|click here to log|technical (issue|difficult|support)|cookie",
  // Codes, passwords and account emails are never opened.
  never: "pass ?code|password|verif(y|ication)|confirm your (identity|email|account)|one[- ]time|security (alert|code)|sign[- ]?in|log ?in(to)?\\b|receipt for your payment|invoice|privacy (notice|policy)|\\bevent id\\b",
  // Mail that is about jobs or tests, but never about an application of his.
  not_from: "myabsorb\\.com|qemailserver\\.com|hunter\\.io|superdayreps|interactive\\.wsj\\.com|bloomberg\\.com$|instructure\\.com|kaptest\\.com|bncollege|stocktradersdaily|interninsider|joinrunway|jobs2web\\.com|dominos|sona-systems|libcal|linkedin\\.com|indeed\\.com|glassdoor|ziprecruiter|wallstreetoasis\\.com|macabacus|adventiscg\\.com|campusgroups\\.com|messaging\\.microsoft|credly\\.com|zendesk\\.com",
  // Handshake sends both receipts and advertising. Only a receipt is read.
  some_from: "joinhandshake\\.com", some_if: "your application|application (was |has been )?(submitted|received)|you applied",
  // Signs of a mailing that went to many people.
  bulk: "unsubscribe|view (this |it |the )?(e-?mail |message )?(in|on) (your |a |the )?(web )?browser|manage (your )?(e-?mail )?(preferences|subscription)|update (your )?(e-?mail )?preferences|opt[- ]out",
  // How a first message says it came about. Nothing is assumed when it does not say.
  named: "(suggested|recommended|encouraged|mentioned|told me|advised)( that)? (i|me)? ?(should |could |to )?(reach|get in touch|contact|connect|speak|talk)|\\b(introduced|connected|referred) (me|us)\\b|'s introduction\\b|(gave|shared|passed)( me| along)? your (name|email|contact|information)",
  met: "\\b(great|nice|pleasure|wonderful|enjoyed|loved) (to |it was |getting to )?(meet|meeting|speaking|connecting|chatting|talking)( with)? you|\\b(we|i) (met|spoke|connected|chatted)( with you| briefly)? (at|during|after)\\b|\\bthank you (so much |again )?for (speaking|taking the time to speak|coming|hosting|presenting)",
};

// Sentences ------------------------------------------------------------------------------
export const tidy = (s) => String(s ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim();
export const bareSubject = (s) => tidy(s).replace(/^(\s*(\[(external|ext)\]|(re|fw|fwd|aw)\s*:|external\s*:))+/gi, "").replace(/\s*\[(external|ext)\]\s*:?/gi, " ").replace(/\s+/g, " ").trim();
// "If you are selected, we will call you" says nothing about whether he was.
const MAYBE = /^(if|should|once|when|whether|in case|unless|after we|as soon as)\b|\b(if (you|your|there|we|selected|the|a|it)|should (you|your|we|i)|whether or not|in the event|may be (invited|asked|contacted)|might be|only (those|candidates|applicants)|(those|candidates|applicants) (who are |who have been |that are )?(selected|chosen|shortlisted|invited)|(selected|successful|shortlisted|qualified) (candidates|applicants))\b/i;
const HIM = /\b(you|your|you're|you've|yours)\b/i;

// "You will not be able to proceed until this is complete" is a warning, not a decision.
const WARN = /\b(until|unless|without|in order to|failure to|if you do not|if not)\b|\b(respond|reply|write back|get back|speak|provide|contact|notify)\b.{0,40}\b(every|each|all|individual)|\boffer you (individual |personal |specific |detailed )?feedback|\bsponsor/i;
const NO = new RegExp([
  "\\b(will not|won't|not) be (moving|proceeding|progressing|advancing|continuing|extending|inviting|offering|able to (offer|move|invite|proceed|progress|advance|extend|continue|take (you|your)))\\b",
  "\\b(decided|chosen|elected|opted) (not to (move|proceed|continue|progress|advance|pursue)|to (move forward|proceed|go forward|go ahead|move ahead|continue|progress|pursue)( \\w+)? (with )?(other|another|different|candidates whose))",
  "\\b(mov(e|ed|ing)|proceed(ed|ing)?|go(ne|ing)?|advanc(e|ed|ing)|continu(e|ed|ing)) (forward |ahead |on )?with (other|another|a different|different|candidates (who|whose|with))", "\\b(candidates|applicants) (whose|who|with) [^.]{0,70}\\b(better|closer|closely|stronger|more)\\b", "\\bnot be filling (the|this|our)\\b", "\\bdo(es)? not (align|match|meet|fit)\\b[^.]{0,30}\\b(needs|requirements|criteria|role|position|looking)", "\\bnot (be )?(moving|proceeding|going|progressing|advancing) (forward|ahead)\\b", "\\b(was|were|is|are) not (among|one of) (those|the)\\b", "\\b(have|has|had|we've) (selected|chosen) (other|another|a different)", "\\b(regret|sorry) (to (inform|advise|let you know|tell|say|share)|that (we|you) (are|were|will|have|cannot|can't|could))",
  // "We will not be taking your application further", in either order.
  "[a-z]: ?(not selected|unsuccessful|declined|rejected|not moving forward)\\b", "\\bnot (be )?(taking|moving|carrying|advancing|progressing|proceeding with) (your (application|candidacy|candidature)|you|it) (any )?(further|forward|ahead|to the next)", "\\byour (application|candidacy) (will|has|was|is|did) not (be |been )?(progress|proceed|mov|advanc|successful|selected|tak)",
  "\\b(cannot|can't|could not|couldn't|unable to|not able to|will not|won't) (extend|make|offer) (you )?(an?|the) (formal )?(offer|position|place|role|spot|interview)\\b(?! to every)", "\\b(decided|chosen|elected|opted) (against|not to) (mov|proceed|continu|progress|advanc|pursu|extend|offer|invit)",
  "\\b(unable|not able) to (offer|invite|progress|advance|extend) you\\b", "\\b(cannot|can't|unable to|not able to) (move|proceed) (forward|ahead|with|further)", "\\bcannot offer you\\b",
  "\\b(were|was|are|is|have|has|will) not (been |be )?(selected|chosen|successful|accepted|admitted|shortlisted|progressed|advanced|invited)\\b", "\\b(have|had) not been (selected|chosen|shortlisted)\\b", "\\bnot (been |be )?(selected (to|for|as|this)|among (those|the) )", "\\bno longer (under consideration|being considered|considering)\\b",
  "\\b(filled (the|our|all) (available )?(\\w+ )?(program|position|role|class|places|spots)|(position|role|program|requisition|vacancy|opening)( (that )?you applied (for|to))? (has|is) (now |already |been )*(filled|closed|cancell?ed))", "\\bpursu(e|ing) (other|another) (\\w+ )?(candidate|applicant)", "\\b(chosen|decided|elected|opted) to (advance|select|interview|go with|hire) (other|another|a different)", "^(application )?status ?: ?(not selected|rejected|declined|unsuccessful|no longer)", "\\bselected (a|the) (finalist|final candidate)\\b", "\\b(unsuccessful|declined your application|your application (was|has been) (declined|rejected))\\b",
  "\\b(position|role|job|opening|requisition)( you applied (for|to))? is no longer (available|open)\\b", "\\bnot (to )?(proceed|move forward|moving forward|proceeding|advance|advancing|progress) (with )?your (application|candidacy)", "\\bin (a different|another) direction\\b", "\\bnot (the right|a|quite the right) (fit|match)\\b", "\\bcandidates whose (\\w+ ){1,3}more closely",
].join("|"), "i");
// Words that come with a decision these patterns may not know. A receipt that has them is read by him.
const DOUBT = /\b(unfortunately|however|although|regret|sorry|disappoint(ed|ing)?|decided|after (careful|thorough|much|due|full|a) |not be (moving|taking|able)|unable|cannot|no longer|not (been )?successful)\b/i, SOFT = /\b(will (carefully |thoroughly )?(review|assess|consider)|respond|reply|contact|notify|every|each|all (applicants|candidates)|individual|volume|if|until|unless|once|should|sponsor|visa)\b/i;
const OFFER = /\b(pleased|delighted|excited|thrilled|happy|pleasure) to (offer you|extend (you )?(an |our |a formal )?offer|present you with an offer)|\b(formal|written|verbal) offer\b|\boffer letter\b|\bextend(ing)? (you|to you) an offer\b|\byour offer (of|for|from|to join)\b/i;
const NOT_OFFER = /not an offer|\boffer you (feedback|a chance|(the|an) (chance|opportunity)|some|more|insight|an interview|a (first|second|final|phone))/i;
const IN = /\byou have been (accepted|admitted)$|\bwelcome you (as|to) (a|an|our|the) ([\w'-]+ ){0,3}(fellow|scholar|class|cohort|program(me)?)\b|\b(acceptance|(been|are|were) (accepted|admitted|selected)( to| into| for| as| to (attend|participate|join))|welcome to the (class|program|cohort)|pleased to (accept|welcome) you|you're in\b)/i;
const NOT_IN = /selected (to|for) (be considered|interview|complete|move|the next|an? (interview|first|second|final|phone))|considered for/i;
const TEST = /\b(online|aptitude|cognitive|behaviou?ral|skills|technical|coding|numerical|verbal|logical|abstract|critical thinking|suited|written|pi|candidate|situational judge?ment|game-based)( (reasoning|ability|thinking|skills|judge?ment))? (assessment|test|challenge)s?\b|\bassessments?\b|\b(hirevue|pymetrics|codility|hackerrank|predictive index|criteria corp|willo|spark ?hire|plum|harver|cappfinity|shl)\b|\bquestionnaire\b|\b(video|one-way|on-?demand|pre-?recorded|recorded|digital|asynchronous|virtual one-way)( video)?[- ](interview|recording|response|submission)s?\b|\bcode ?signal\b|\btask awaits you\b|\bsuited (profile|scores?|results?)\b/i;
const TESTS = new RegExp(TEST.source, "gi");
// Emails that a test company sends itself are always about a test, whatever words they use.
const TESTER = /(^|\.)(criteriacorp|modernhire|hirevue|pymetrics|willotalent|wellsuited|predictiveindex|codility|hackerrank|codesignal|sparkhire|shl|cappfinity|harver|plum)\./;
const CASE = /\bcase study\b|\b(modeling|modelling) test\b|\bwriting (task|assignment|sample|test)\b/i;
const TALK = /\binterviews?\b|\bsuper ?day\b|\b(first|second|third|final|1st|2nd|3rd)[- ]round\b|\bphone screen/i;
const ASK = /\binvit(e|ed|ing|ation)\b|\b(schedule|set up|arrange|book)\b|\brequest(ed|ing)?\b|\bselected\b|\bavailabilit|\bmove(d)? (you )?(forward|on) to\b|\bconfirm(ed|ing|ation)?\b|\bpleased\b|\bcongratulations\b|\badvanc|\barranged\b|\binterview (slots?|times?)\b|\b(please|calendar) (hold|block)\b|\b(would|'d) (like|love|be (happy|delighted|glad)) to (have|see|host|welcome) you\b|\b(pick|choose|select) (a|your) (time|slot)\b|\bare you (free|available)\b|\byou be (free|available)\b|\blet (me|us) know (when|which|what|if|your)\b|\breminder (of|about|for|that) your\b/i;
// What only an invitation says. Inside a receipt, nothing weaker counts as one.
const INVITES = /\binvit(e|ing) you\b|\byou(?:'ve| have| are|'re) (?:been )?(?:invited|selected|shortlisted|scheduled|confirmed|advanc)|\b(?:would|'d) (?:like|love) to (?:invite|schedule|speak|meet|interview|set up|arrange|have you)|\byour (?:[\w-]+ ){0,3}interview (?:is|has been|will)|\b(?:schedule|book|confirm) your (?:[\w-]+ ){0,3}interview/i;
// A panel, a dinner or a talk about interviews is not one.
const EVENT = /\b(hear from|panel|webinar|workshop|info(rmation)? session|networking|dinner|reception|fireside|open house|conference|office hours|prepared? for (their|your|the) interviews|interviews? (tips|prep\w*|skills|process works))\b/i, ROUND = /\b(first|second|third|final|1st|2nd|3rd)[- ]round\b|\binvite you (to|for) (an? |your )?([\w-]+ ){0,3}interview\b|\byour interview\b/i;
const LIVE = /\b(zoom|phone|call|teams|in[- ]person|onsite|on-site|minutes?|round|super ?day|with (you|the team))\b/i;
const TODO = /\bmust (?:\w+ ){0,2}(?:complete|take|finish|submit)\b|\b(?:is|are) waiting\b|\brecord your (?:answers|responses|video)\b|\b(?:still )?(?:outstanding|pending|not (?:yet )?(?:been )?(?:completed|finished|submitted))\b|\bplease (?:\w+ ){0,3}(?:submit|return|send|finish|take|prepare)\b|\binvit(e|ed|ing|ation)\b|\baction (required|items?)\b|\b(required|need(ed)?|asked|have|yet|remember|reminder|please|must|recommend( you)?|continue|next step|link|click|able) (?:\w+ ){0,3}to (?:\w+ )?complete\b|\bto complete\b|\bplease (?:\w+ ){0,3}(?:complete|create)\b|\byou will have until\b|\bdue\b|\breminder\b|\brequires?\b|\bdeadline\b|\bnext (step|stage)\b|^complete (a|an|the|your)\b|\bremember (to|your)\b|\btake the\b|\b(?:like|want|ask(?:ing)?) you to (?:\w+ ){0,2}(?:take|complete|do|finish)\b|\bawaits you\b|\bpending invitation\b|\bstill waiting\b/i;
const DID = /\bthank(?:s| you) for (your time in )?(completing|submitting|taking|recording|finishing)\b|^completed\b|\b(assessment|test|interview) completion\b|\byou(?:'ve| have) (?:successfully )?completed\b|\bhas been completed\b|\byou're all done\b|\b(answers|responses|results?|interview|assessment|video|recording|submission)\b[^.!?]{0,70}? (has|have|was|were) (been )?(successfully )?(received|submitted)\b|\b(interview|assessment|test|video|responses|submission) (received|submitted)$|\breceived your (interview|assessment|test|video|responses|answers)\b|\bsuccessfully (completed|submitted)\b/i;
const GOT = /\b(received|receipt of) (?:your|the|an) (?:[\w'-]+ ){0,4}(application|submission|resume|profile)|\b(application|submission|resume)\b[^.!?]{0,140}? (?:has|have|had|was|were) (?:now |successfully |also )?(?:been )?(received|submitted)\b|\bapplication (?:#?[A-Z]{0,4}[-_]?\d+ )?(received|confirmation)\b|^(?:your )?application (?:submitted|completed?)\b|^(?:congratulations\W+)?you applied (?:to|for)\b|\bappreciate (?:you|your) (?:applying|application)\b|\b(?:reviewing|considering) your application (?:for|to)\b|\bthank(?:s| you)(?: so much| very much)?(?: again)? for (?:your )?(applying|submitting|(?:the )?(?:recent )?(?:application|submission)|taking the (?:time to apply|first step))|\bsuccessfully (?:applied|submitted|received your)|\b(completing|successfully completed) your application\b|\byou(?:'ve| have) applied\b|\bby applying to\b|\btook to apply\b|\bconfirm that your application\b|\bapplication (?:was |has been )?submitted successfully\b|\bwe(?:'ve| have) (?:got )?your application\b|\byour application is (?:now )?complete\b/i;
// A list kept by a student group or a partner is not the firm's own application.
const PARTNER = /\bsuccessfully applied for .+ \| .+\bapply by\b|\bapplication tracked\b|\b(interest form|survey|waitlist|rsvp|event registration)\b/i;
const OPEN = /\b(incomplete|not (yet )?(been )?(completed|submitted|finished)|finish (applying|your application)|complete your (job |online )?application|application in progress|saved (application|job))\b/i;
const SHUT = /\b(no longer accepting (applications|candidates)|application deadline (has )?(missed|passed))\b/i;
const LATE = /\b(assume (that )?you are no longer|assume (that )?you have withdrawn|(assessment|test|invitation|link|interview) has (now )?(expired|closed)|(deadline|window) (for|to) [^.!?]{0,80}(has|have) (now )?(passed|closed|ended)|can no longer (complete|take|submit)|withdrawn your (application|candidacy)|your application (has been|was) (withdrawn|closed))\b/i;
// The firm took a request back, or changed a plan.
const NEVER_MIND = /\b(disregard|ignore|no longer (need|required?|necessary)|do(n't| not) need to)\b.*\b(assignment|assessment|test|task|invitation|e-?mail)\b/i;
const MOVED = /\b(re-?schedul|postpon|push(ed|ing)? (back|out)|cancel(l?ed|l?ing|lation)?\b|(mov|chang)(e|ed|ing) (the (date|time) of )?(your|our|the) ([\w-]+ ){0,3}(interview|super ?day)|(change|new (date|time)) (to|of|for) (your|our|the) ([\w-]+ ){0,3}(interview|super ?day))/i;
const NEWS = /\b(did you know|how (we|to|our)|workshop|mock interviews?|interview (tips|guide|prep\w*|course)|prep(aration)? (for|session|course)|now open|are (now )?(live|open)|now live|just (posted|dropped|released)|opening soon|open(s)? (on )?(january|february|march|today)|new (job |internship |summer )?(opportunit|application|role|posting)|apply (now|today|by|before|to bookmarked)|(invite|invited|invitation|reminder|prepare|chance|time|last chance|don't forget) to apply|chance to join|days? left|last (chance|reminder)|information session|info session|webinar|newsletter|podcast|fireside|speaker series|career fair|season's greetings|recruiting (process|timeline|update|tips)|register (now|today|here)|save the date|your resume could|long weekend)\b/i;
// About an application of his, in words these rules may not know.
const HIS = /\b(your ([\w&'. -]{2,40} )?(application|candidacy)|submission (confirmation|received)|application (update|status)|candidacy update|update on your)\b/i;
const NOT_HIS = /\byour application (underway|in (early|today|now|by|before)|today|now|by|materials|tracker|experience|process|portal)\b/i;
// Said to him, by a firm he knows, and plainly more than an advertisement. Someone has to read it.
const TO_HIM = /\byou(?:'ve| have) been (?:selected|chosen|shortlisted|invited)\b|\byour (?:resume|background|profile|experience) (?:stood out|impressed|caught)\b|\bimpressed (?:by|with) your\b|\b(?:video|phone|zoom|teams|introductory) (?:call|chat) with (?:our|the|one|two|me|a member)\b|\b(?:tests?|assessments?|offer|decision)\b[^.!?]{0,60}\b(?:you|your)\b|\b(?:you|your)\b[^.!?]{0,60}\b(?:tests?|assessments?|offer|decision)\b/i;

const ROUNDS = [["final", /\b(final|last)[- ]round\b|\bsuper ?day\b/i], ["second", /\b(second|2nd)[- ]round\b/i], ["first", /\b(first|1st|initial)[- ]round\b|\bphone screen/i]];
const PROVIDERS = [["HireVue", /\bhirevue\b/i], ["Pymetrics", /\bpymetrics\b/i], ["Suited", /\bsuited\b|wellsuited/i], ["Criteria", /\bcriteria (corp|assessment|test|cognitive)|criteriacorp/i], ["Predictive Index", /\bpredictive ?index\b|\bpi (cognitive|behaviou?ral) assessment/i], ["Willo", /\bwillo\b|willotalent/i], ["Spark Hire", /\bspark ?hire\b/i], ["Codility", /\bcodility\b/i], ["HackerRank", /\bhackerrank\b/i], ["CodeSignal", /\bcode ?signal\b/i], ["SHL", /\bshl\b/i], ["Modern Hire", /modernhire|\bmodern hire\b/i], ["Workday", /\bworkday (assessment|task)\b|\btask awaits you\b/i]];

// Dates ----------------------------------------------------------------------------------
const MONTHS = "january february march april may june july august september october november december".split(" "), MONTH = MONTHS.map((m) => (m.length > 3 ? `${m.slice(0, 3)}(?:${m.slice(3)}|t)?` : m)).join("|");
const pad = (n) => String(n).padStart(2, "0");
const real = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === +d ? `${y}-${pad(m)}-${pad(d)}` : null; };
const DAY = new RegExp(`\\b(?:(${MONTH})\\.?,? (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?|(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTH})\\.?,?(?: (20\\d\\d))?|(\\d{1,2})/(\\d{1,2})/(20\\d\\d|\\d\\d)|(20\\d\\d)-(\\d\\d)-(\\d\\d))\\b`, "gi");
const CLOCK = /\b(\d{1,2})(?::(\d\d))? ?(a\.?m\.?|p\.?m\.?)(?![a-z])/gi;
const ZONES = [["America/New_York", /\b(e[sd]?t|eastern)\b/i], ["America/Chicago", /\b(c[sd]t|ct|central)\b/i], ["America/Denver", /\b(m[sd]t|mountain)\b/i], ["America/Los_Angeles", /\b(p[sd]?t|pacific)\b/i], ["Europe/London", /\b(gmt|bst|london time)\b/i]];
// Every date in a line. One without a year is the next such day after the email, unless that day
// was only a few weeks before it.
export function datesIn(s, sent) {
  const out = [], month = (w) => MONTHS.findIndex((x) => x.startsWith(w.toLowerCase().slice(0, 3))) + 1;
  for (const m of tidy(s).matchAll(DAY)) {
    let y = m[3] ?? m[6] ?? m[9] ?? m[10];
    const mo = m[1] ? month(m[1]) : m[5] ? month(m[5]) : +(m[7] ?? m[11]), d = +(m[2] ?? m[4] ?? m[8] ?? m[12]);
    if (y && y.length === 2) y = "20" + y;
    if (!y) { y = +sent.slice(0, 4); const near = real(y, mo, d); if (near && near < sent && (Date.parse(sent) - Date.parse(near)) / 864e5 > 60) y++; }
    const day = real(+y, mo, d);
    if (day) out.push({ day, at: m.index, end: m.index + m[0].length });
  }
  return out;
}
const clocksIn = (s) => [...tidy(s).matchAll(CLOCK)].map((m) => ({ time: `${pad((+m[1] % 12) + (/^p/i.test(m[3]) ? 12 : 0))}:${m[2] ?? "00"}`, at: m.index })).filter((c) => /^([01]\d|2[0-3]):[0-5]\d$/.test(c.time));
const zoneIn = (s) => ZONES.find(([, re]) => re.test(s))?.[0] ?? null;

// Which role --------------------------------------------------------------------------------
const CODE = /\b(?:(?:JR|REQ|R)[-_ ]?\d{4,}(?:[-_]\w{1,4})?|\d{6,20})\b/gi, NUMBERED = /\b(?:req(?:uisition)?|job)(?: ?(?:id|number|no\.?|#))?[ :#]{1,3}([A-Z]{0,3}[-_]?\d{4,12})\b/gi;
const ROLE = /\b(analyst|associate|intern|internship|trainee|fellow(ship)?|summer|program(me)?|academy|summit|scholar|challenge|competition|insights?|connect|discovery|sophomore|graduate|engineer|assistant|co-?op|apprentice|boot ?camp|forum|accelerator)s?\b/i;
const THING = "(position|role|opening|opportunity|program(?:me)?|internship|job|requisition)(?=\\s*(?:[.,!;:)(]|$|(?:here |online )?(?:at|with|has|have|had|is|was|are|and|or|in|application|that|which|we|you|for|on)\\b))";
// Each pattern says whether it reads the subject (0) or the lines (1), and whether its words alone
// prove that a title follows, as in "for the ... position".
const TITLES = [
  [0, 1, /\bapplication (?:to|for) (?:the )?(.+?) at [^-]{2,60}? (?:was|has been) (?:submitted|received)\b/i], [0, 1, /\b(?:application (?:submitted|received) ?[:-]|you applied (?:to|for)) (?:the )?(.+?) at .{2,60}$/i],
  [0, 1, /\bapplication for (?:[\w&. ]+'s )?(.+?) role has been\b/i], [0, 1, /\b(?:your )?application (?:at|to|with) [^-]{2,60} - (.+)$/i], [0, 1, /\bapplication (?:confirmation|received|update)\b[^-]{0,12}(?: - | for )(.+)$/i], [0, 1, /\breceived your application for (.+)$/i], [0, 1, /\bapplication for the (?:position|role) of (.+)$/i],
  [0, 0, /^(.{6,110}?)(?: - |: )(?:the )?(?:outcome|decision|update|status|result)s?\b/i], [1, 1, /\bas (?:an?|our) ((?:[\w&,-]+ ){0,6}(?:analyst|associate|intern))\b/i],
  [0, 1, /\b(?:recent )?(?:job )?application for (.+)$/i], [0, 1, /\bupdate on your application - (.+)$/i], [0, 0, /\bupdate on your (.+?) application\b/i], [0, 1, /\bjob ?: (.+)$/i], [0, 0, /\bnext steps?: (.+)$/i], [0, 1, new RegExp(`\\bapplying (?:for|to) (?:the |our )?(.+?) ${THING} (?:at|with)\\b`, "i")], [0, 0, /\bapplying (?:for|to) (?:the |our )(.+)$/i],
  [0, 1, new RegExp(`\\binterest in (?:the |our )(.+?) ${THING}`, "i")], [0, 0, /\binterest in (?:[\w&. ]+'s )(.+?)[!.]*$/i], [0, 1, new RegExp(`\\bregarding (?:the |our )(.+?) ${THING}`, "i")], [0, 0, /\bfor your job application!? .* - (.+)$/i], [0, 0, /^(?:update ?: )?[^|]{2,50} \| (.+)$/i],
  [0, 0, /^(?:[^-!]{2,40} - |.*!\s*)((?:.*\b(?:analyst|intern|internship|program|associate|boot ?camp|forum)\b).*)$/i], [0, 0, /^(?:action required ?: )?(.*\b20\d\d\b.*?)(?: application)?(?: follow[- ]up)?$/i],
  [1, 1, new RegExp(`\\b(?:role|position|opening) of (?:the )?(.+?)(?= at | with | and (?:are|is|will|have|look|we)\\b| that | which |\\.? we |,? we | has been|\\. |\\.?$)`, "i")], [1, 1, new RegExp(`\\bapplying to req\\.? \\S+ - (.+?) ${THING}`, "i")],
  [1, 1, /\breceived your application for (?:our |the )?(.+?)(?= and (?:are|is|will|have|look|we)\b| role\b| position\b|,? making|\. |\.?$)/i], [1, 1, new RegExp(`\\b(?:apply(?:ing)?|applied|application|apply|considered|interest|interview|submission|completing your application) (?:to|for|in) (?:our |the |a |an |one of our )(.+?) ${THING}`, "i")],
  [1, 1, /\breceived your (?:completed )?(.+?) application\b/i], [1, 1, /\bapplications for (.+?)(?=,? making|\. |\.?$)/i], [1, 1, /\bposition ?: (.+)$/i], [1, 0, /\bapplying to [\w'& ]{2,40}'s (.+?)(?:!|\.|$)/i], [1, 0, /\bapplying (?:to|for) (?:the |our )(.+?)(?:!|\. |\.?$| at )/i],
  [1, 0, /\bconsidered for our (.+?)(?:\. |\.?$)/i], [1, 0, /\binterest in (?!our |joining|employment|working|the position|new |career)(?:the )?(.+?)(?:!|\. |\.?$)/i], [1, 0, new RegExp(`\\bfor the (.+?) (?:application |${THING})`, "i")], [1, 0, /\b(?:invited|submission) to the (.+? program)\b/i], [1, 0, /\b(?:reviewing|considering) your application for (?:the |our )?(.+?)(?= ?[.!;]|$)/i],
  // The whole title first, commas included. Then only what stands before the first comma.
  ...["", ","].map((more) => [1, 0, new RegExp(`\\b(?:application|applied|interviews?|candidacy|considered|assessment|test|offer) (?:for|to) (?:the |our |a |an )?(.+?)(?= ?[.!;:${more}]|$| at | with | on | and (?:are|is|will|have|we)\\b| has | have | was | is | will | via | which | that )`, "i")]), [1, 0, /^((?:R|JR|REQ)[-_]?\d{4,} .+)$/i],
  // A line with nothing in it but a title and a job number.
  [1, 0, /^([A-Z0-9][^.!?:]{7,120}?)[\s\-|(#]+(?:JR|REQ|R)?[-_]?\d{5,12}\)?$/],
];
const NOISE = [/\s*\b(?:(?:1st|2nd|3rd|first|second|third|final)[- ]round )?(?:interview|process|case study|acceptance|invitation)(?: (?:request|invitation|confirmation|process))?(?: due .*)?$/i, /\s*\b(?:opportunity|position|role|opening|application)$/i, /\b(campus recruiting|early careers|students? & graduates?)\b ?-? ?/gi, /\((open|evergreen|paid|remote|hybrid|on-?site|usa?|rising juniors?[^)]*|sophomores?[^)]*|[^)]*apply by[^)]*)\)/gi, /\b(open|evergreen)\b$/i, /\s*,?\s*(and are currently|and is currently|and will be|and have).*$/i, /\s+-\s+(we|you|and|it|this|our|thank|thanks|please)\b.*$/i, /[\s,-]+(an?|the)$/i, /\s+(role|position|program|internship)?\s*\bby (the |\w+day|\d|january|february|march|april|may|june|july|august|september|october|november|december).*$/i, /\s+-\s+(application |candidate )?(status|update|decision|outcome|application update|application status)$/i];
function cleanTitle(s) {
  let t = tidy(s).replace(CODE, " ").replace(/\breq\.? ?\d+\b/gi, " ");
  for (const re of NOISE) t = t.replace(re, " ");
  return t.replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").replace(/^[\s\-:|,.]+|[\s\-:|,.(!]+$/g, "").replace(/\s+-\s+-\s+/g, " - ").replace(/ \| /g, " - ").slice(0, 160).trim();
}
// A group's name, standing alone: a few plain words, one of which is a line of business.
const UNIT = /^(?!.*\b(thank|thanks|received|confirmation|application|update|careers?|recruit\w*|campus|team|event|your|for|next)\b)(?=.*\b(advisory|banking|capital|credit|markets?|solutions|restructuring|coverage|lending|equity|investments?|sales|trading|research|wealth|asset|finance|technology|healthcare|energy|industrials|real estate|infrastructure|structured?|securiti[sz]ed|leveraged|treasury|risk|strategy|m&a|mergers)\b)[\w&,'/ ]{4,60}$/i;
// Places are kept apart from the title, because "Analyst - New York" is the analyst role in New York.
const CITY = ["New York City", "New York", "NYC", "Manhattan", "San Francisco", "Los Angeles", "Chicago", "Charlotte", "Atlanta", "Boston", "Houston", "Dallas", "Seattle", "Miami", "Denver", "Minneapolis", "Philadelphia", "Washington", "Toronto", "London", "Hong Kong", "Singapore", "Menlo Park", "Palo Alto", "Nashville", "Detroit", "Alpharetta", "Milwaukee", "Cleveland", "Richmond", "Baltimore", "Austin", "Salt Lake City", "Stamford", "Greenwich", "St. Petersburg", "Tampa", "Bothell", "Phoenix", "Pittsburgh", "Columbus", "Montreal", "Jersey City"];
const STATE = "(?:, ?(?:[A-Z]{2}|D\\.C\\.)(?![A-Za-z]))?", CITIES = `(${CITY.map((c) => c.replace(".", "\\.")).join("|")}|NY|N\\.Y\\.|SF|LA)`;
const PLACE = new RegExp(`(?:\\s*[-,(/]\\s*|\\s+in\\s+|\\s+)${CITIES}${STATE}(?=\\s*(?:[-,)/]|$|\\(|20\\d\\d\\b|(?:generalist|office|based)\\b))\\)?`, "g");
// "Summer Analyst - New York Capital Solutions": after a dash, a place can come before the group.
const BEFORE = new RegExp(`( - |, |\\()${CITIES}${STATE} (?=[A-Z])(?!City\\b)`, "g");
// "The Credit Summer Analyst role in New York": here the place comes after the word "role".
const IN_CITY = new RegExp(`\\b(?:position|role|program(?:me)?|internship|opportunity|opening)s? (?:based |located )?in (?:our )?${CITIES}\\b`);
const FULL = { NY: "New York", "N.Y.": "New York", NYC: "New York", "New York City": "New York", Manhattan: "New York", SF: "San Francisco", LA: "Los Angeles" };
function splitPlace(title) {
  const found = [], note = (city) => found.push(FULL[city] ?? city);
  const rest = title.replace(BEFORE, (all, lead, city) => { note(city); return lead; }).replace(PLACE, (all, city) => { note(city); return all.includes("(") && !all.includes(")") ? " (" : " "; });
  const role = rest.replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").replace(/\s+([,)])/g, "$1").replace(/^[\s\-:|,.]+|[\s\-:|,.(/]+$/g, "").trim();
  return { role: role.length > 3 ? role : title, office: [...new Set(found)].join(", ") || null };
}

// Which firm ----------------------------------------------------------------------------------
// Companies that run hiring systems, tests and calls. Their own name in an email says nothing.
const COURIER = /^(workday|greenhouse|ashby|lever|yello|hirevue|pymetrics|suited|criteria|criteria corp|willo|modern hire|handshake|predictive index|the predictive index|thrive|oracle|microsoft|google|apple|zoom|calendly|spark hire|optimal|linkedin)$/;
// Every saved firm's names, looked up by their first word. Built once for each list of firms.
const indexes = new WeakMap();
const index = (firms) => {
  if (!indexes.has(firms)) {
    const by = new Map(), put = (w, x) => (by.get(w) ?? by.set(w, []).get(w)).push(x);
    for (const firm of firms) for (const n of namesOf(firm)) {
      const want = n.all.length > 1 && n.short.length ? n.short : n.all, courier = COURIER.test(want.join(" "));
      if (!want.length || (want.length === 1 && want[0].length < 2)) continue;
      put(want[0], { firm, want, courier });
      if (want.length > 1 && n.run.length > 7) put(n.run, { firm, want: [n.run], courier, run: true });
    }
    indexes.set(firms, by);
  }
  return indexes.get(firms);
};
// Every saved firm a text names, and where. A one-word name has to be written like a name.
export function firmsIn(text, firms) {
  const by = index(firms), flat = [], as = [], out = [];
  for (const m of tidy(text).matchAll(/[A-Za-z0-9&.']+/g)) for (const w of plain(m[0]).split(" ")) if (w) { flat.push(w); as.push(m[0]); }
  flat.forEach((w, at) => { for (const x of by.get(w) ?? []) if (x.want.every((v, k) => flat[at + k] === v) && (x.want.length > 1 || x.run || /^[A-Z0-9]/.test(as[at]))) out.push({ firm: x.firm, at, words: x.want.length, courier: x.courier }); });
  // "Northfold Credit" is not also "Northfold".
  return out.filter((x) => !out.some((y) => y.firm !== x.firm && y.words > x.words && y.at <= x.at && y.at + y.words >= x.at + x.words));
}
const SHOP = /(^|\.)(myworkday|greenhouse(-mail)?|ashbyhq|lever|yello|criteriacorp|modernhire|willotalent|thriveapp|oraclecloud|cloud|icims|smartrecruiters|workable|successfactors|taleo|avature|jobvite|brassring|eightfold|hirevue|pymetrics|wellsuited|predictiveindex|calendly|zoom|qualtrics|qemailserver|zendesk|gmail|outlook|yahoo)\./;
// "pwpcareers.tal.net" or "careerhub.newyorklife.com" says whose email it is.
function fromDomain(domain, firms) {
  const parts = String(domain ?? "").toLowerCase().split("."), host = parts.includes("tal") ? parts[0].replace(/-?careers?$/, "") : SHOP.test(parts.join(".") + ".") ? null : parts.at(-2);
  if (!host || host.length < 2) return null;
  const fits = (h) => firms.filter((f) => namesOf(f).some((n) => n.run === h || n.key === h || (h.length > 4 && (n.run.startsWith(h) || n.key.startsWith(h) || (n.key.length > 4 && h.startsWith(n.key))))));
  // A few large firms own their whole ending, as in "hr.bnpparibas". Of a family, the parent sends.
  const hits = fits(host), last = hits.length ? hits : fits(parts.at(-1)), own = last.filter((f) => !last.some((x) => x.id === f.parent));
  return own.length === 1 ? own[0] : null;
}
// Where the words of an email name the employer, saved or not.
const NAMED = [/\bapplication (?:to|for) .+? at ([A-Z][\w&'. ]{1,40}?) (?:was|has been) (?:submitted|received)\b/i, /\b(?:application (?:submitted|received) ?[:-]|you applied (?:to|for)) .+? at ([A-Z][\w&'. ]{1,40}?)[.!]?$/i, /\byour ([A-Z][\w&'. ]{1,40}?) (?:job |internship |campus )?application\b/, /\b(?:applying|application|applied) (?:to|with|at) (?!the |our |a |an |one |req|new )([A-Z][\w&'. ]{1,40}?)(?=[!.,;]|'s | and | for | as |$)/, /\b(?:position|role|opening|opportunity|opportunities|internship|program|intern role) (?:at|with) ([A-Z][\w&'. ]{1,40}?)(?=[!.,;]|'s | and | for |$)/, /\binterest in (?:joining )?(?!the |our |a |an )([A-Z][\w&'. ]{1,40}?)(?=[!.,;]|'s | and | for |$)/, /^([A-Z][\w&'. ]{1,40}?)(?:'s)? (?:campus |university |early careers? |global )?(?:recruit(?:ing|ment)|talent acquisition|careers|human capital|human resources)(?: team)?\.?$/];
// Titles Are Often Written Like This. Only the name should keep its capitals.
const COMMON = /\b(Your|Applying|Application|Applied|To|With|At|For|The|Our|A|An|One|New|Position|Role|Opening|Opportunity|Opportunities|Internship|Program|Interest|In|Joining|Has|Been|Submitted|Received|Job|Campus|And|As|Was|Recent|Online|Summer|Candidate|Status)\b/g;
const kin = (x, y) => x === y || x.parent === y.id || y.parent === x.id || (!!x.parent && x.parent === y.parent);
const one = (l) => { const u = [...new Set(l)]; return u.length === 1 ? u[0] : null; };

// The answer, or null when it is not news about an application of his. "mail" is { subject, lines,
// domain, day, firm, bulk, blind }. "firm" is the id of the firm whose people use that email address,
// and "blind" means that only the subject is known.
export function readMail(mail, firms) {
  const subject = bareSubject(mail.subject), lines = (mail.lines ?? []).map(tidy).filter(Boolean), sent = mail.day, all = [subject, ...lines];
  const said = all.filter((s, i) => i === 0 || !MAYBE.test(s) || /\b(was|were|is|are) not (among|one of)\b/i.test(s)), has = (re, not) => said.find((s) => re.test(s) && !(not && not.test(s)));
  const text = all.join("\n"), provider = PROVIDERS.find(([, re]) => re.test(`${mail.domain ?? ""}\n${text}`))?.[0] ?? null, got = has(GOT);
  let kind = null, why = null, also = null, maybe = null;
  const pick = (k, line) => { if (!kind && line) { kind = k; why = line; } };
  if (PARTNER.test(subject)) return null;
  // "Getting interviews but not moving forward?" is an advertisement. A decision is never a question.
  const ASKS = /\?\W*$/;
  // A mailing can quote one.
  // Only what the email itself says now, to him. A quotation, "not yet" or news about others is no decision.
  const HISOWN = (s) => HIM.test(s) || all.some((x) => HIS.test(x));
  const no = said.filter((s) => NO.test(unquoted(s)) && !WARN.test(s) && !ASKS.test(s) && !offerTakenBack(s) && !(mail.bulk && (s.startsWith('"') || !HISOWN(s)))), firmly = no.filter((s) => !notDecided(s));
  pick("rejected", firmly[0]);
  pick("offer", said.find((s, i) => OFFER.test(unquoted(s)) && !ASKS.test(s) && !NOT_OFFER.test(s) && (i === 0 || (HIM.test(s) && !mail.bulk))));
  // An offer that is taken back, or words that sound like a decision and are none, are for him to read.
  if (!mail.bulk && (!kind || kind === "offer")) { const gone = said.find((s) => offerTakenBack(s)); if (gone) { kind = "unread"; why = gone; } }
  if (!kind && !mail.bulk && (no.length || said.some((s) => NO.test(s) && !unquoted(s).match(NO))) && !said.some((s) => INVITES.test(s))) {
    if (corrects(all) || !standsOpen(all)) pick("unread", no[0] ?? said.find((s) => NO.test(s)));
    // "Not yet. We are still reviewing" changes nothing.
    else return null;
  }
  if (!kind && !mail.bulk && !has(LATE) && corrects(all) && (HIS.test(text) || TALK.test(text) || TEST.test(text))) { const s = said.find((x) => corrects([x])); if (s && !NEVER_MIND.test(s)) pick("unread", s); }
  // An application he has not finished is not news. A test that belongs to one he sent is.
  if (!kind && ((OPEN.test(subject) && !lines.some((s) => TEST.test(s) && HIM.test(s))) || has(SHUT))) return null;
  pick("late", has(LATE));
  if (!kind && NEWS.test(subject) && !GOT.test(subject)) return null;

  const without = (s) => s.replace(TESTS, " "), talked = said.filter((s, i) => TALK.test(without(s)) && !(EVENT.test(s) && !ROUND.test(s)) && (i === 0 || HIM.test(s) || (!got && !mail.bulk && /\b(we|our|i|please)\b/i.test(s) && !/\b(were|was|have been|are) (invited|selected|chosen)\b/i.test(s)))), inSubject = TALK.test(without(subject));
  // Inside a receipt, talk of interviews is about what may come, unless it plainly invites him.
  // A mailing says "schedule a mock interview" to everyone.
  const calls = (s) => ((got && !inSubject) || mail.bulk ? INVITES : ASK).test(without(s)) && !/\b(mock|practice) interview/i.test(s);
  const byTester = TESTER.test(`${mail.domain ?? ""}.`), live = byTester ? null : talked.find((s) => calls(s) && LIVE.test(without(s)) && !GOT.test(s)), tested = live ? [] : said.filter((s) => byTester || TEST.test(s) || CASE.test(s)), undone = all.find((s) => NEVER_MIND.test(s) && !MAYBE.test(s));
  if (undone) pick("unread", undone);
  if (!kind && tested.length) {
    const did = tested.find((s) => DID.test(s) && !TODO.test(s)) ?? said.find((s) => DID.test(s) && /\b(answers|responses|questionnaire|assessment|interview|test|video)\b/i.test(s) && !TODO.test(s));
    // "Case study: ..." in the subject, and "please send it by January 9" in a line of its own.
    const todo = tested.find((s) => TODO.test(s) || ASK.test(s)) ?? (tested[0] === subject && !mail.bulk && said.some((s) => TODO.test(s) && HIM.test(s)) ? subject : undefined);
    if (did && !(todo && TEST.test(subject) && TODO.test(subject))) pick("tested", did);
    else pick(CASE.test(todo ?? tested[0]) && !TEST.test(todo ?? tested[0]) ? "case" : "test", todo);
  }
  if (!kind && inSubject) pick("moved", all.find((s) => MOVED.test(s) && !MAYBE.test(s) && !/\b(need|like|have|wish) to (reschedul|cancel)/i.test(s)));
  if (!kind && talked.length) pick("interview", [live ?? talked.find(calls) ?? (inSubject && !mail.bulk && lines.some((s) => ASK.test(s) || (/^\W*(date|when|time|day)( and time)? ?:/i.test(s) && datesIn(s, sent).length)) ? subject : null)].find((s) => s && !GOT.test(s)));
  pick("selected", said.find((s, i) => IN.test(s) && !ASKS.test(s) && !NOT_IN.test(s) && !/\bapplication\b/i.test(s) && (i === 0 || HIM.test(s))));
  // A test that a receipt only mentions as the next step does not hide the receipt.
  if (kind === "test" && got && !TEST.test(subject) && (GOT.test(subject) || !TODO.test(subject))) { also = why; kind = "submitted"; why = got; }
  if (!kind && got && lines.some((s) => DOUBT.test(s) && !SOFT.test(s))) pick("unread", lines.find((s) => DOUBT.test(s) && !SOFT.test(s)));
  // A friend can forward the receipt of his own application.
  if (!kind && got && /^\s*(fw|fwd)\s*:/i.test(mail.subject ?? "") && /(^|\.)(gmail|yahoo|outlook|hotmail|icloud|aol|me|live|proton)\.(com|net|me)$/.test(mail.domain ?? "")) pick("unread", got);
  pick("submitted", got);
  if (!kind && !mail.bulk) {
    // A waitlist is neither yes nor no. An offer known only by its subject is worth reading at once.
    pick("unread", all.find((s) => waiting(s) && HIM.test(s)) ?? (mail.blind && /\b(offer|congratulations|decision|outcome)\b/i.test(subject) && !NEWS.test(subject) ? subject : undefined));
  }
  if (!kind) {
    if (HIS.test(subject) && !NOT_HIS.test(subject)) why = subject;
    else if (!mail.bulk) why = lines.find((s) => HIS.test(s) && !NOT_HIS.test(s) && !MAYBE.test(s)) ?? null;
    // Its text has not arrived, and the subject alone says it could matter.
    if (!why && mail.blind && !mail.bulk && (TALK.test(subject) || TEST.test(subject) || CASE.test(subject))) why = subject;
    maybe = !why && !mail.bulk && !NEWS.test(text) ? said.find((s) => TO_HIM.test(s)) : null;
    if (!why && !maybe) return null;
    why ??= maybe;
    kind = "unread";
  }

  // The firm: whose address it is, then the one named beside the application, then the only one named.
  const saved = (s) => { const l = firmsIn(s, firms); return l.length ? l.filter((x) => !x.courier).map((x) => x.firm) : matchFirms(firms, s).filter((x, i, a) => x.how === "sure" && a.length === 1).map((x) => x.firm); };
  const spots = NAMED.flatMap((re) => all.flatMap((s) => [s, s.replace(COMMON, (v) => v.toLowerCase())]).map((s) => re.exec(s)?.[1]).filter(Boolean)), strong = one(spots.flatMap(saved)), from = firms.find((f) => f.id === mail.firm) ?? fromDomain(mail.domain, firms), named = (s) => one(firmsIn(s, firms).filter((x) => !x.courier).map((x) => x.firm));
  const firm = from ? (strong && kin(strong, from) ? strong : from) : strong ?? named(subject) ?? named(text);
  const other = firm ? null : spots.map((s) => s.trim().replace(/\s+(team|recruiting|careers)$/i, "")).find((s) => s.length > 1 && !COURIER.test(plain(s))) ?? null;

  if ((maybe && !firm) || (kind === "test" && mail.bulk && !byTester && !firm && !other)) return null;

  // The role, from the first pattern that gives something that reads like one. A rejection names it
  // before the decision. What comes after is an invitation to try something else.
  const end = kind === "rejected" ? lines.indexOf(why) : -1, told = (end >= 0 ? lines.slice(0, end + 1) : lines).filter((s) => !/\b(encourage|invite|welcome) you to (re-?)?(apply|explore|consider|continue|review|visit)|\bother (roles|opportunities|positions)\b|\bapply (again|to our)\b/i.test(s));
  const reads = (t, plainly) => t.length > 3 && t.length < 130 && (ROLE.test(t) || (plainly && /^[A-Z0-9]/.test(t) && t.split(" ").length > 1)) && !/^(open|current) (roles?|positions?|opportunit|applications?|reqs?)/i.test(t) && !/^(an?|the|our|this|your|any|all|other|confirm|complete|submit|register|join|apply|update|finish|accept|schedule|view|see|read|take|save|get)\b/i.test(t) && !MAYBE.test(t);
  let title = null;
  for (const [where, plainly, re] of TITLES) {
    for (const s of where ? told : [subject]) { const m = re.exec(s), t = m && cleanTitle(/^(intern|program)/i.test(m[2] ?? "") ? `${m[1]} ${m[2]}` : m[1]); if (t && reads(t, plainly)) { title = t; break; } }
    if (title) break;
  }
  // "Northfold Debt Advisory - 2028 Summer Analyst": the group stands before the dash.
  const lead = title && firm && subject.includes(` - ${title}`) ? subject.slice(0, subject.indexOf(` - ${title}`)) : "", group = lead ? bareName(lead, firm) : "";
  if (group !== lead && UNIT.test(group) && namesOf({ name: group }).some((n) => n.own)) title = `${group} - ${title}`;
  const place = title ? splitPlace(withoutName(title, firm)) : { role: null, office: null }, { role } = place, office = place.office ?? (title ? told.concat(subject).filter((s) => plain(s).includes(plain(title).slice(0, 24))).map((s) => IN_CITY.exec(s)?.[1]).filter(Boolean).map((city) => FULL[city] ?? city)[0] ?? null : null);
  const near = [subject, ...lines.filter((s) => (title && plain(s).includes(plain(title).slice(0, 24))) || /\b(req|requisition|job number|job id|position ?:|applying to)\b/i.test(s) || (s.search(CODE) >= 0 && ROLE.test(s)))].join("\n");
  const codes = [...new Set([...[...near.matchAll(NUMBERED)].map((m) => m[1]), ...(near.match(CODE) ?? [])].map((c) => c.replace(/\s+/g, "").replace(/[-_]v\d{1,2}$/i, "")).filter((c) => !/^20[23]\d(0[1-9]|1[0-2])?\d{0,2}$/.test(c)))];
  const years = [...new Set(`${title ?? ""}`.match(/\b20[23]\d\b/g) ?? [])], season = /\bsummer\b/i.test(title ?? "") ? "Summer " : "";
  const weight = weigh({ all, kind, claim: why, claims: kind === "rejected" ? firmly : null, firm: firm?.name, bulk: mail.bulk, blind: mail.blind, domain: mail.domain, raw: mail.subject });
  const out = { doubt: weight.doubt, back: weight.back || (kind === "unread" && corrects(all)), several: !!weight.several, facts: weight.facts, kind, why: why.slice(0, 300), firm: firm?.id ?? null, firm_name: firm?.name ?? other, role, office, requisition: codes[0] ?? null, cycle: years.length === 1 ? `${season}${years[0]}` : null, provider, group: weight.facts.groups.length === 1 ? weight.facts.groups[0] : null, his: all.some((s) => HIS.test(s) || GOT.test(s)), ...(also && { also }), ...(kind === "test" && got && { receipt: true }) };
  if (kind === "moved") Object.assign(out, movedTo(all, sent));
  if (kind === "interview") Object.assign(out, when(all, sent), { round: ROUNDS.find(([, re]) => re.test(text))?.[0] ?? null });
  if (["test", "case"].includes(kind) || also) Object.assign(out, due(all, sent));
  return out;
}
// "Northfold Summer 2027 Internship Program" at Northfold, without the firm's own name.
function bareName(s, firm) {
  for (const n of namesOf(firm)) { const w = (n.short.length ? n.short : n.all).join("[\\W_]+"), t = s.replace(new RegExp(`^((?:20\\d\\d )?)${w}\\b(?:'s)?[\\s\\-:|]*`, "i"), "$1").trim(); if (t !== s) return t; }
  return s;
}
const withoutName = (title, firm) => { const t = firm ? bareName(title, firm) : title; return t.length > 6 && ROLE.test(t) ? t : title; };
// When an interview is. Only a line that announces it counts, never a deadline to answer by.
function when(all, sent) {
  const ahead = (s) => datesIn(s, sent).filter((d) => d.day >= sent), told = (s) => /\b(date|when|scheduled|confirmed|booked|interview is|taking place|will be held)\b/i.test(s) || ahead(s).some((d) => /\b(interviews?|round|super ?day)\b[^.]{0,90}\b(on|for|is) (\w+day,? )?$|\b(hold(ing)?|block(ing)?|(schedule|itinerary|agenda) for) (\w+day,? )?$/i.test(tidy(s).slice(0, d.at)));
  // A reminder says "tomorrow", and counts from the day it was sent.
  const soon = all.find((s) => TALK.test(s) && HIM.test(s) && /\b(today|tomorrow)\b/i.test(s) && !ahead(s).length && !/\b(reply|respond|by|before|until|deadline|due|availability)\b/i.test(s));
  if (soon) { const c = clocksIn(soon)[0]; return { day: shift(sent, /\btomorrow\b/i.test(soon) ? 1 : 0), time: c?.time ?? null, zone: c ? zoneIn(soon) : null }; }
  const line = all.find((s) => ahead(s).length && told(s) && !/\b(reply|respond|by|before|until|deadline|due|availability|availabilities|one of|or)\b|\b(travel|arrival|departure|start|end|birth|graduation|application|posting|check-?in|check-?out|flight|hotel) (date|time)s?\b/i.test(s));
  // Two days in one line could be a choice between them. The email is kept, and the date is left open.
  if (!line || new Set(ahead(line).map((d) => d.day)).size > 1) return { day: null, time: null, zone: null };
  const i = all.indexOf(line), day = ahead(line)[0].day, near = [line, all[i + 1] ?? "", all[i - 1] ?? ""], timed = near.find((s) => clocksIn(s).length);
  return { day, time: timed ? clocksIn(timed)[0].time : null, zone: timed ? zoneIn(near.join(" ")) : null };
}
// The new day of an interview that was moved: the one after "to", never the one it was moved from.
function movedTo(all, sent) {
  for (const s of all) for (const d of datesIn(s, sent).filter((x) => x.day >= sent).reverse()) {
    if (/\b(to|for|new (date|time)( is)?:?) (\w+day,? )?$/i.test(tidy(s).slice(0, d.at)) && !/\bcancel/i.test(s)) { const after = tidy(s).slice(d.end), c = clocksIn(after)[0]; return { day: d.day, time: c?.time ?? null, zone: c ? zoneIn(after) : null }; }
  }
  return { day: null, time: null, zone: null };
}
// By when a test has to be done: a date, or a number of hours from the email.
function due(all, sent) {
  for (const s of all) for (const d of datesIn(s, sent)) {
    const before = tidy(s).slice(Math.max(0, d.at - 60), d.at).replace(/\b([ap])\.m\./gi, "$1m"), by = /\b(by|until|due|before|expires?( on)?|deadline|no later than|closes?)\b([^.]*)$/i.exec(before);
    if (d.day >= sent && by) { const after = tidy(s).slice(d.end, d.end + 40), c = clocksIn(after)[0] ?? clocksIn(by[3])[0] ?? null; return { due: d.day, due_time: c?.time ?? null, due_zone: c ? zoneIn(by[3] + " " + tidy(s).slice(d.end, d.end + 80)) : null, hours: null }; }
  }
  const h = /\bwithin (?:the next )?(\d{1,3}|two|three|five|seven|ten) (hours|(?:calendar |business )?days)\b|\b(\d{2,3}) hours\b/i.exec(all.join("\n")), n = h && (h[3] ? +h[3] : { two: 2, three: 3, five: 5, seven: 7, ten: 10 }[h[1].toLowerCase()] ?? +h[1]);
  return { due: null, due_time: null, due_zone: null, hours: n ? (h[2]?.toLowerCase().includes("day") ? n * 24 : n) : null };
}
// The moment a clock time in some time zone stands for.
export function moment(day, time, zone) {
  const guess = Date.parse(`${day}T${time}:00Z`), parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess)).map((p) => [p.type, p.value]));
  return new Date(2 * guess - Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`)).toISOString().slice(0, 19) + "Z";
}
