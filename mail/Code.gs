/**
 * High Finance CRM: the email side.
 *
 * This is a small Apps Script project of its own. README.md in this folder has every step.
 *
 * Every half hour it looks at the emails that are already saved in your Drive, and sends the CRM:
 *   - about an application: the subject, and the few lines that say what happened
 *   - to or from someone you know there: who, when and the subject
 *   - a first message to someone new: the subject and the first name, so you can add them
 * Nothing else leaves Google. It never sends a whole email, a link, a phone number or a code.
 *
 * It can only read. Google gives it no permission to change a file, and it cannot reach your mailbox
 * at all, so it can never send, answer, move or delete an email. The workbook and the scripts that
 * bring your email in stay exactly as they are.
 *
 * To run it by hand, choose checkNow. To stop it, choose pause. To start again, choose connect.
 */
const SETTINGS = {
  site: "https://YOUR-CRM.workers.dev",
  // Your last name, and any first name your email goes by. It tells your own messages apart from theirs.
  me: ["YOUR-LAST-NAME", "YOUR-FIRST-NAME"],
  // Your school's email addresses. Mail from there is never read for news about a job.
  school: ["YOUR-SCHOOL.edu"],
  // Anyone else whose mail is never news about an application of yours, such as a place you work.
  skip: [],
  // Where your email is: the workbook with one row for each email, the name of that tab, and the
  // folder with a text file for each day. An ID is the long part in the middle of a file's address.
  workbook: "YOUR-WORKBOOK-ID", tab: "Email Index", folder: "YOUR-TEXT-FOLDER-ID", zone: "America/New_York",
  // How many days back it looks, and how many hours it waits for the text of an email before it goes
  // by the subject alone. If the text comes later, the CRM reads it then. More days let the first run
  // catch up on more.
  days: 10, wait: 3,
  // How long one run may take, in seconds. What is left waits for the next one.
  longest: 240,
};

// To start, stop, and run by hand ----------------------------------------------------------
// The key is kept in this project's own settings, never in the code: Project Settings, then Script
// Properties, a property called key.
function connect() {
  if (/YOUR-/.test(JSON.stringify(SETTINGS))) return console.log("Fill in the settings at the top of this file first.");
  if (!/^mail_[\w-]{43}$/.test(key_())) return console.log(key_() ? "That is not an email key. It starts with mail_ and is 48 characters long. Copy it again from the website, under Settings." : "Add the key first. Open Project Settings, the gear on the left. Under Script Properties, add one called key, and paste the key from the CRM website as its value. Save it, then run connect again.");
  // One timer, twice an hour. Running this again replaces it.
  timers_().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("timed").timeBased().everyMinutes(30).create();
  checkNow();
}
function checkNow() { console.log(run_()); }
function timed() { run_(); }
function pause() { timers_().forEach(function (t) { ScriptApp.deleteTrigger(t); }); console.log("Paused. Run connect to start again."); }
function timers_() { return ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === "timed"; }); }
function store_() { return PropertiesService.getScriptProperties(); }
function key_() { return (store_().getProperty("key") || "").trim(); }

// One run -------------------------------------------------------------------------------------
// It remembers which emails it has sent, one short list for each day, and starts with the oldest.
function run_() {
  const lock = LockService.getScriptLock(), began = Date.now();
  if (!lock.tryLock(5000)) return "Another run is still going.";
  try {
    const store = store_(), key = key_();
    if (!key) return "Not connected yet. Run connect first.";
    const rows = rows_(new Date(began - SETTINGS.days * 864e5)), sent = sent_(store, rows);
    // An email that was read by its subject alone is looked at again for ten days, in case its text comes.
    const left = rows.filter(function (m) { const how = sent.of(m); return how !== "done" && !(how === "blind" && began - m.at > 864e6); });
    let failed = 0, crm = null;
    const result = { did: [], waiting: 0, problems: 0 }, newest = rows.length ? rows[rows.length - 1].at : null;
    let seen = store.getProperty("text") || null;
    if (left.length) {
      const texts = {};
      for (let i = 0; i < left.length; i++) {
        const m = left[i];
        if (Date.now() - began > SETTINGS.longest * 1000) { result.waiting += left.length - i; break; }
        if (!(m.day in texts)) texts[m.day] = texts_(m.day);
        m.text = m.key in texts[m.day] ? texts[m.day][m.key] : null;
        if (m.text !== null && (!seen || m.at.toISOString() > seen)) seen = m.at.toISOString();
        const before = sent.of(m), blind = m.text === null;
        // Already read by its subject alone, and the text is still not here.
        if (before === "blind" && blind) continue;
        if (!before && blind && Date.now() - m.at < SETTINGS.wait * 36e5) { result.waiting++; continue; }
        // Who is in the CRM, and what to look for. Asked once, and only when there is something to send.
        if (!crm) { const start = JSON.parse(post_(key, { step: "start" })); crm = { look: start.look, book: book_(start) }; }
        const got = one_(key, m, crm.book, crm.look, blind, before === "blind");
        // One email that fails waits for the next run. Two in a row mean that the CRM is not there.
        if (got === null) { result.problems++; if (++failed > 1) break; continue; }
        failed = 0;
        got.forEach(function (x) { result.did.push(x); });
        sent.mark(m, blind ? "blind" : "done");
        // What was sent is written down along the way, in case Google stops the run.
        if (i % 20 === 19) sent.save();
      }
      sent.save();
      if (seen) store.setProperty("text", seen);
    }
    // The website shows when this last worked, and what it did.
    post_(key, { step: "done", newest: newest, text: seen, waiting: result.waiting, problems: result.problems, did: result.did.slice(-60) });
    const saved = result.did.filter(function (x) { return x.did === "saved"; }).length, asked = result.did.filter(function (x) { return x.did === "asked"; }).length;
    return (result.did.length ? result.did.length + " emails looked at. " + saved + " saved, " + asked + " waiting for your answer." : "Nothing new.") + (result.waiting ? " " + result.waiting + " wait for their text or for the next run." : "") + (result.problems ? " The CRM did not answer about " + (result.problems > 1 ? result.problems + " of them" : "one of them") + ". The next run tries again." : "");
  } catch (e) {
    console.error(e);
    return "Not finished: " + e.message;
  } finally { lock.releaseLock(); }
}

// One email can be two things: a message from someone he knows, and news about an application.
function one_(key, m, book, look, blind, again) {
  const out = [], re = function (k) { return new RegExp(look[k], "i"); }, base = { key: m.key, at: m.at.toISOString(), subject: plain_(m.subject) }, note = function (r) { out.push({ key: m.key, at: base.at, subject: base.subject, did: r.did, what: r.what, seq: r.seq }); };
  const send = function (step, mail) { try { return JSON.parse(post_(key, { step: step, mail: mail })); } catch (e) { console.error(e); if (e.refused) return { did: "refused", what: e.message, seq: null }; return null; } };
  const who = who_(m, book, look);
  if (who) { const r = send("letter", Object.assign({}, base, who, { firm: book.domains[m.domain] || null })); if (!r) return null; if (r.did !== "nothing") note(r); }
  if (m.folder === "Sent" || school_(m.domain) || under_(m.domain, SETTINGS.skip) || re("not_from").test(m.domain) || re("never").test(m.subject) || (re("some_from").test(m.domain) && !re("some_if").test(m.subject))) return out;
  const top = split_(m.text).top;
  if (!re("gate").test(m.subject + "\n" + top.slice(0, 700))) return out;
  const r = send("news", Object.assign({}, base, { domain: m.domain, firm: book.domains[m.domain] || null, lines: blind ? [] : lines_(m.text, look), bulk: re("bulk").test(m.text || ""), blind: blind, again: again }));
  if (!r) return null;
  note(r);
  return out;
}

// The emails of the last days, oldest first, from the tab that already lists them.
function rows_(since) {
  const all = Sheets.Spreadsheets.Values.get(SETTINGS.workbook, "'" + SETTINGS.tab + "'").values || [[]], head = all[0].map(function (h) { return String(h).trim().toLowerCase(); }), at = {};
  [["time", "time et"], ["folder", "folder"], ["subject", "subject"], ["domain", "source domain"], ["key", "mail key"]].forEach(function (c) { at[c[0]] = head.indexOf(c[1]); if (at[c[0]] < 0) throw new Error("The " + SETTINGS.tab + " tab has no column called " + c[1] + "."); });
  const out = [], seen = {};
  all.slice(1).forEach(function (row) {
    // Google leaves out empty cells at the end of a row.
    const r = head.map(function (h, i) { return String(row[i] === undefined ? "" : row[i]); }), key = r[at.key].trim(), when = time_(r[at.time]);
    if (!/^[\w-]{6,60}$/.test(key) || !when || when < since || seen[key]) return;
    seen[key] = true;
    out.push({ key: key, at: when, day: Utilities.formatDate(when, SETTINGS.zone, "yyyy-MM-dd"), folder: r[at.folder].trim(), subject: r[at.subject], domain: r[at.domain].trim().toLowerCase() });
  });
  return out.sort(function (x, y) { return x.at - y.at; });
}
function time_(s) { const t = String(s).replace(/\bET\b/, "").replace(/\s+/g, " ").trim(); try { return /^[A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d\d [AP]M$/.test(t) ? Utilities.parseDate(t, SETTINGS.zone, "MMM d, yyyy h:mm a") : null; } catch (e) { return null; } }

// The text of one day's emails, by key, from the files that are already in Drive.
function texts_(day) {
  const out = {}, files = DriveApp.getFolderById(SETTINGS.folder).searchFiles('title contains "MailText ' + day + '"');
  while (files.hasNext()) {
    const text = files.next().getBlob().getDataAsString("UTF-8"), one = /^##### MAIL ([\w-]+) #####\n([\s\S]*?)\n##### END \1 #####/gm;
    for (let m = one.exec(text); m; m = one.exec(text)) { const at = m[2].indexOf("\nText:\n"); if (at >= 0) out[m[1]] = m[2].slice(at + 7); }
  }
  return out;
}

// Which emails were sent, in one line of keys for each day. An asterisk means by subject alone.
function sent_(store, rows) {
  const days = {}, name = function (day) { return "sent " + day; };
  rows.forEach(function (m) { if (!days[m.day]) { days[m.day] = {}; (store.getProperty(name(m.day)) || "").split(" ").filter(Boolean).forEach(function (k) { days[m.day][k.replace("*", "")] = k.slice(-1) === "*" ? "blind" : "done"; }); } });
  const changed = {};
  return {
    of: function (m) { return days[m.day][m.key]; },
    mark: function (m, how) { days[m.day][m.key] = how; changed[m.day] = true; },
    save: function () {
      Object.keys(changed).forEach(function (d) { store.setProperty(name(d), Object.keys(days[d]).map(function (k) { return k + (days[d][k] === "blind" ? "*" : ""); }).join(" ")); });
      // Days it no longer looks at are forgotten.
      store.getKeys().filter(function (k) { return /^sent \d{4}-/.test(k) && !days[k.slice(5)]; }).forEach(function (k) { store.deleteProperty(k); });
    },
  };
}

// Talking to the CRM. Sending the same thing again is safe, so a brief outage is simply retried.
function post_(key, body) {
  let res;
  for (let n = 0; ; n++) {
    res = UrlFetchApp.fetch(SETTINGS.site + "/mail", { method: "post", contentType: "application/json", headers: { Authorization: "Bearer " + key }, payload: JSON.stringify(body), muteHttpExceptions: true, followRedirects: false });
    if ((res.getResponseCode() < 500 && !/same moment/.test(res.getContentText())) || n > 1) break;
    Utilities.sleep(1500 * (n + 1));
  }
  const text = res.getContentText();
  if (res.getResponseCode() === 200) return text;
  let why = "The CRM did not answer properly.";
  try { why = JSON.parse(text).error || why; } catch (e) { /* not from the CRM */ }
  // One email the CRM will not take must not hold up the others. A wrong key stops everything.
  throw Object.assign(new Error(why), { refused: [400, 403, 404, 409].indexOf(res.getResponseCode()) >= 0 });
}

// Reading one email ---------------------------------------------------------------------
// His own earlier message below a reply is not news. It does say who he wrote to.
function split_(text) {
  const t = String(text || "").replace(/\r\n?/g, "\n"), cut = t.search(/\n\s*(From: .+\n(\s*\n)*\s*(Sent|Date|To): |-{3,} ?Original (Message|Appointment) ?-{3,}|On .{6,90} wrote:|_{20,}\n)/);
  return cut < 0 ? { top: t, below: "" } : { top: t.slice(0, cut), below: t.slice(cut) };
}
// Links, pictures, phone numbers, addresses and codes are taken out before anything is chosen.
function plain_(s) {
  return String(s).replace(/\[(link|image|cid)[^\]]*\]/gi, " ").replace(/<?https?:\/\/\S+/g, " ").replace(/\bwww\.\S+/g, " ").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ").replace(/\+?\d?[ .(-]{0,2}\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}\b/g, " ")
    .replace(/((?:pass ?code|password|pin|verification code|security code|one-time code)\W{0,4}(?:is\W+)?)[\w-]{4,12}/gi, "$1").replace(/[\u200b-\u200f\ufeff\u00ad\u034f]/g, "").replace(/[\u00a0\t ]+/g, " ").trim();
}
// The lines that could say what happened to an application, in their own words and order.
function lines_(text, rules) {
  const about = new RegExp(rules.about, "i"), drop = new RegExp(rules.drop, "i"), sign = new RegExp(rules.sign, "i"), out = [];
  let size = 0;
  split_(text).top.split("\n").forEach(function (line) {
    // One sentence at a time, so that small print beside the news does not hide it.
    plain_(line).split(/(?<=[a-z0-9)’"] ?[.!?])(?<!\b(?:[ap]\.m|Co|Inc|Ltd|Corp|St|Mr|Ms|Mrs|Dr|Jr|No)\.)\s+(?=[A-Z“"])/).forEach(function (s) {
      if (s.length < 4 || drop.test(s)) return;
      if (out.length >= rules.lines || size > rules.size || !(about.test(s) || (s.length < 90 && sign.test(s)))) return;
      const kept = s.length > 320 ? s.slice(0, 320) : s;
      out.push(kept);
      size += kept.length;
    });
  });
  return out;
}

// Who a message was with -----------------------------------------------------------------
// The people in the CRM, looked up by address, first name and recent subject.
function book_(start) {
  const book = { byAddress: {}, byDomain: {}, byFirst: {}, byFirm: {}, bySubject: {}, firms: {}, domains: {} }, votes = {}, put = function (map, k, v) { (map[k] = map[k] || []).push(v); };
  start.firms.forEach(function (f) { book.firms[f[0]] = [f[1]].concat(String(f[2] || "").split(",")).map(word_).filter(function (n) { return n.length > 1; }); });
  start.people.forEach(function (p) {
    const one = { id: p[0], name: p[1], firm: p[2], addresses: p[3] };
    put(book.byFirst, word_(p[1]).split(" ")[0], one);
    if (p[2]) put(book.byFirm, p[2], one);
    p[3].forEach(function (a) {
      const domain = a.split("@")[1];
      book.byAddress[a] = one;
      put(book.byDomain, domain, one);
      if (p[2] && !shared_(domain)) { votes[domain] = votes[domain] || {}; votes[domain][p[2]] = (votes[domain][p[2]] || 0) + 1; }
    });
  });
  start.threads.forEach(function (t) { put(book.bySubject, word_(bare_(t[1])), t[0]); });
  // Whose address a domain is: the firm nearly everyone there belongs to.
  Object.keys(votes).forEach(function (d) { const l = Object.keys(votes[d]).sort(function (x, y) { return votes[d][y] - votes[d][x]; }); if (l.length === 1 || votes[d][l[0]] >= 3 * votes[d][l[1]]) book.domains[d] = l[0]; });
  return book;
}
// An address that people at many firms use says nothing about where someone works.
function shared_(domain) { return /(^|\.)(gmail|yahoo|outlook|hotmail|icloud|aol|me|live)\.(com|net)$/.test(domain) || school_(domain); }
function school_(domain) { return under_(domain, SETTINGS.school); }
function under_(domain, list) { return list.some(function (s) { return domain === s || domain.slice(-s.length - 1) === "." + s; }); }
// Whether a quoted sender is him: by any of his names, or by the first few of them only.
function mine_(x, first) { const said = x ? " " + word_(x.name + " " + (x.address || "").split("@")[0]) + " " : ""; return SETTINGS.me.slice(0, first || SETTINGS.me.length).some(function (n) { return said.indexOf(" " + word_(n) + " ") >= 0; }); }
function word_(s) { return String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim(); }
function bare_(s) { return String(s || "").replace(/^(\s*(\[(external|ext)\]|(re|fw|fwd|aw)\s*:|external\s*:))+/gi, "").replace(/\s*\[(external|ext)\]\s*:?/gi, " ").replace(/\s+/g, " ").trim(); }
function addresses_(s) { return (String(s || "").match(/[\w.+'-]+@[\w-]+(\.[\w-]+)+/g) || []).map(function (a) { return a.toLowerCase().replace(/^'|'$/g, "").replace(/^mailto:/, ""); }); }
function only_(l) { const seen = {}, out = l.filter(function (p) { return p && !seen[p.id] && (seen[p.id] = true); }); return out.length === 1 ? out[0] : null; }

// The first quoted header below an answer: who wrote the message he answered, or who he had written to.
function quoted_(below) {
  const line = function (word) { const m = new RegExp("(?:^|\\n)[ >*]*" + word + ":[ *]*([^\\n]+)", "i").exec(below); return m ? m[1] : ""; };
  const people = function (s) { return s.split(/;|,(?=[^<]*<)/).map(function (x) { const a = addresses_(x)[0] || null; return { address: a, name: x.replace(/<[^>]*>|\[[^\]]*\]|["']/g, " ").replace(a || "\n", " ").replace(/\s+/g, " ").trim() }; }).filter(function (x) { return x.address || x.name.split(" ").length > 1; }); };
  return { from: people(line("From")), to: people(line("To")) };
}
// Who it was to or from, which way it went, and how a first message says it came about. An answer
// quotes the address it came from. A new message has to greet the person by first name and name
// their firm. If more than one person could be meant, nobody is named, and he is asked.
function who_(mail, book, look) {
  const subject = bare_(mail.subject), parts = split_(mail.text), quoted = quoted_(parts.below), thread = /^\s*(\[external\]:?\s*)?re\s*:/i.test(mail.subject), from = String(mail.domain || "").toLowerCase();
  if (/^(accepted|declined|tentative|cancell?ed|updated invitation|invitation|forward)\b.{0,12}:/i.test(subject) || /^cancell?ed event/i.test(subject)) return null;
  // An address says it best. A full name that only one person has comes second.
  const byName = function (name) { const w = word_(name), turned = /^([^,]+),\s*(.+)$/.exec(name), l = (book.byFirst[w.split(" ")[0]] || []).concat(turned ? book.byFirst[word_(turned[2]).split(" ")[0]] || [] : []); return only_(l.filter(function (p) { const n = word_(p.name); return n === w || (turned && n === word_(turned[2] + " " + turned[1])); })); };
  const who = function (x) { return (x.address && book.byAddress[x.address]) || (x.name ? byName(x.name) : null); };
  const threads = (book.bySubject[word_(subject)] || []).filter(function (id, i, l) { return l.indexOf(id) === i; });
  if (mail.folder === "Sent") {
    // He answers someone, or follows up on a message of his own.
    const own = mine_(quoted.from[0], 1), answered = own ? quoted.to[0] : quoted.from[0], known = answered && who(answered), top = parts.top.slice(0, 900), all = " " + word_(subject + " " + top) + " ", first = (/^\s*(?:hi|hey|hello|dear|good (?:morning|afternoon|evening))\s+([A-Z][^\s,!.:]+)/i.exec(top) || [])[1], greeted = first ? book.byFirst[word_(first)] || [] : [];
    const named = only_(greeted.filter(function (p) { return (book.firms[p.firm] || []).some(function (n) { return all.indexOf(" " + n + " ") >= 0; }); }));
    const more = { way: "sent", thread: thread, answer: thread && !!answered && !own, thanks: /^thank/i.test(subject) || /thank(s| you)[^.!?]{0,90}\b(time|speaking|speak|talk|talking|conversation|chat|call|insight|advice|meeting|meet)\b/i.test(top.slice(0, 350)), how: new RegExp(look.named, "i").test(subject + "\n" + top) ? "named" : new RegExp(look.met, "i").test(top.slice(0, 500)) ? "met" : null };
    if (known) return Object.assign({ person: known.id }, more);
    if (answered && answered.address && thread) return null;
    if (threads.length === 1 && (thread || greeted.some(function (p) { return p.id === threads[0]; }))) return Object.assign({ person: threads[0] }, more);
    if (named && !thread) return Object.assign({ person: named.id }, more);
    // A first message to someone who is not in the CRM, or who could be one of several people there.
    const outreach = first && !thread && /\b(reaching out|student|sophomore|coffee chat|your path|introduc)/i.test(subject + " " + top) && !/^(professor|prof|dr|mr|ms|mrs|team|all|everyone|there)$/i.test(first) && !/^[A-Z]{2,}$/.test(first);
    return outreach ? Object.assign({ stranger: { name: first, maybe: greeted.map(function (p) { return p.id; }).slice(0, 6) } }, more) : null;
  }
  const back = /^(undeliverable|undelivered|delivery (status|has failed|failure)|mail delivery|returned mail)/i.test(subject), auto = /^(automatic reply|auto(matic)?[- ]?(reply|response)|out of (the )?office)|\booo\b/i.test(subject);
  if (back) { const a = addresses_(mail.text).filter(function (x) { return book.byAddress[x]; })[0]; return a ? { person: book.byAddress[a].id, way: "bounce", thread: true, address: a } : null; }
  // Only an answer counts. A mailing from someone he knows is not one.
  if (!thread && !auto) return null;
  const same = function (d) { return d === from || from.slice(-d.length - 1) === "." + d || d.slice(-from.length - 1) === "." + from; }, way = auto ? "auto" : "reply";
  const near = function (p) { return p.addresses.some(function (a) { return same(a.split("@")[1]); }) || (!!p.firm && book.domains[from] === p.firm); };
  // His own message below the answer says who he had written to. A signature says it too.
  const to = quoted.to.filter(function (x) { return x.address && same(x.address.split("@")[1]); }), signature = addresses_(parts.top.slice(-700)).filter(function (a) { return same(a.split("@")[1]); }), signed = " " + word_(parts.top) + " ";
  const one = (to.length === 1 && who(to[0])) || only_(signature.map(function (a) { return book.byAddress[a]; })) || only_((book.byDomain[from] || []).filter(function (p) { return signed.indexOf(" " + word_(p.name) + " ") >= 0; }));
  const fresh = to.length === 1 && !book.byAddress[to[0].address] ? to[0].address : null;
  if (one && near(one)) return Object.assign({ person: one.id, way: way, thread: thread }, fresh && { address: fresh });
  if (threads.length === 1 && (book.byDomain[from] || []).some(function (p) { return p.id === threads[0]; })) return { person: threads[0], way: way, thread: thread };
  // "Best, Mary" from a firm where only one Mary is known.
  const there = (book.byDomain[from] || []).concat(book.byFirm[book.domains[from]] || []), end = parts.top.replace(/\n\s*(sent from|get outlook)[\s\S]*$/i, "").trim().split("\n").filter(function (l) { return l.trim(); }).slice(-4).map(word_), bye = to.length ? null : only_(there.filter(function (p) { const f = word_(p.name).split(" ")[0]; return end.some(function (l) { return l === f || l === word_(p.name) || new RegExp("^(best|thanks|thank you|regards|cheers|sincerely|warmly|all the best|best regards|kind regards) " + f + "$").test(l); }); }));
  if (bye) return { person: bye.id, way: way, thread: thread };
  // Someone new who answered a message of his.
  const mine = mine_(quoted.from[0]);
  return way === "reply" && mine && to.length === 1 && to[0].name.split(" ").length > 1 && !shared_(from) ? { stranger: { name: to[0].name, email: to[0].address, maybe: [] }, way: way, thread: thread } : null;
}
