// The recruiting CRM's tools. JonahOS checks the sign-in and the permission, then asks
// the CRM through a private binding inside Cloudflare. No CRM record is kept here.
import { z } from "zod";

// The test copy reads made-up records. In the real JonahOS this is false.
const crmTest = true;
const crmDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use a date as YYYY-MM-DD");
const crmWords = (max, about) => (about ? z.string().trim().min(1).max(max).describe(about) : z.string().trim().min(1).max(max));
const crmWhole = (lo, hi, about) => (about ? z.number().int().min(lo).max(hi).describe(about) : z.number().int().min(lo).max(hi));
const crmList = (max, about) => z.array(z.string().trim().min(1).max(max)).max(8).describe(about);
const crmLink = z.string().url().max(500);
// Everything is optional unless it is marked with "need".
const crmSome = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.optional()]));
const crmFirm = crmWords(120), crmRole = crmWords(160), crmCycle = crmWords(80, "Such as Summer 2028"), crmPerson = crmWords(120, "Name or record number"), crmApp = crmWords(12, "Such as A0012, when two fit"), crmSince = { since: crmWhole(0, 1e9, "Revision of the last answer. Only what is new comes back"), day: crmDay.describe("Its as_of day") };
const crmPlace = { firm: crmFirm, role: crmRole, office: crmWords(80), team: crmWords(120, "Group"), division: crmWords(120), requisition: crmWords(80, "Exactly as stated"), cycle: crmCycle };
const crmSource = crmWords(200, "Where this came from");
const crmClock = crmWords(40, "With its zone, such as 3 PM ET");
const crmNew = z.boolean().describe("Only if it is not saved yet. Look first");
const crmPromise = (about) => z.array(z.object({ what: crmWords(300), by: crmDay.optional() })).max(6).describe(about);
const crmFormat = z.enum(["technical", "behavioral", "mixed", "rapid", "resume", "credit_case", "equity_case", "superday", "firm", "drill"]);
const crmMistake = z.object({ mistake: crmWords(12, "A mistake he made before, such as VM0003, if it is the same one").optional(), what: crmWords(300, "What went wrong, in one line").optional(), kind: z.enum(["knowledge", "concept", "calculation", "formula", "assumption", "downside", "communication", "structure", "length", "speed", "application", "incomplete", "behavioral"]).optional().describe("The main cause. application: he knew it but could not apply it"), also: z.array(z.string().max(20)).max(4).optional(), severity: crmWhole(1, 3, "3 would cost him an interview").optional(), corrected: crmWords(2000, "The right reasoning").optional(), next: crmWords(300, "The next exercise").optional(), said_by_jonah: z.boolean().optional().describe("True only if he named it himself, about a real interview") });
const crmAnswer = { question: crmWords(12, "Its number, such as VQ0012").optional(), text: crmWords(1200, "The question, if it has no number yet").optional(), topic: crmWords(80).optional(), said: crmWords(6000, "What he answered, summarized").optional(), corrected: crmWords(2000, "The right reasoning, if he was wrong").optional(), better: crmWords(4000, "A better answer in words he would say").optional(), next: crmWords(300, "The next exercise").optional(), mistakes: z.array(crmMistake).max(5).optional(), story: crmWords(12, "The story he used, such as VB0002").optional() };
const crmKey = { good_answer_covers: crmWords(2000, "For a new question").optional(), model_answer: crmWords(4000, "For a new question").optional() };
const crmMarks = { ...crmKey, difficulty: crmWhole(1, 4, "For a new question").optional(), note: crmWords(400, "The mark in one line").optional(), review: crmWords(4000, "Your full comment").optional(), score: crmWhole(0, 4, "The overall mark, by the guide crm_practice gave").optional(), marks: z.object(Object.fromEntries(["technical", "reasoning", "structure", "communication", "judgment"].map((k) => [k, crmWhole(0, 4).optional()]))).optional() };
const crmHeard = { asked: crmWords(600).optional(), wording: z.enum(["exact", "paraphrased", "subject"]).optional().describe("subject: only the subject is known"), went: z.enum(["missed", "partly", "good", "strong", "unclear"]).optional() };
const crmAfter = {
  ...crmSome({ firm: crmFirm, role: crmRole, application: crmApp, round: z.enum(["first", "second", "final", "other"]), day: crmDay, record: z.enum(["transcript", "notes", "memory", "messages"]).describe("What this comes from"), covered: crmWords(2000), felt: z.enum(["strong", "good", "mixed", "poor", "unclear"]), learned: crmWords(1500), missing: crmWords(1500, "What nobody remembers"), transcript: crmWords(200, "Its name and date, so that it is imported once"), format: z.enum(["video", "phone", "in_person", "recorded", "written", "case", "superday"]), minutes: crmWhole(1, 600), felt_note: crmWords(600, "His own words about it"), assessment: crmWords(4000, "Your own view, kept apart"), replace: z.boolean().describe("True only if he wants what is already written replaced") }),
  questions: z.array(z.object({ ...crmAnswer, ...crmHeard })).max(30).optional(), feedback: z.array(z.object({ said: crmWords(4000), exact: z.boolean() })).max(10).optional().describe("From the interviewer"), source: crmSource,
};
const crmDebrief = "Saves how a real interview went, once it has taken place. Only what he or the transcript says. Mark a question exact only with the exact words. Never add one that was only prepared, or a whole transcript.";

// Each tool: the permission it needs, what it is for, and what it takes. ChatGPT has refused connectors
// whose tools took 5,000 tokens or more to describe, and every chat pays for them, so the words here are
// few and the everyday tools stay well below that. The limits on each field are checked when a tool is used, and the answer names what to fix.
const crmSet = {
  crm_today: ["read", "the owner's recruiting day and week: priorities with reasons, roles to apply to, the next 14 days, deadlines, interviews, replies and promises due, people to write to, open questions.", {}],
  crm_questions: ["read", "Open questions only he can settle, urgent first. Ask one or two, in plain words, with the listed choices. Never answer for him.", crmSome({ ...crmSince, routine: crmWhole(1, 30) })],
  crm_person: ["read", "One person, ready for a call: the last talk, what to bring up, his news since, their advice, questions already asked, promises, introductions.", { name: crmPerson }],
  crm_keep_in_touch: ["read", "His network: who to write to now and why, thank-yous and follow-ups he owes, who has not heard how it went, who to leave alone, days coming up, and who should hear his news.", {}],
  crm_outreach: ["read", "Always call this before drafting an email or LinkedIn message for him: whether now is a good moment, why, what they could say, earlier subjects, and his writing rules. Follow the rules.", { name: crmPerson }],
  crm_find: ["read", "With firm: his applications there, people he knows, the application limit and ways in. Without: the roles in a cycle, by status.", crmSome({ firm: crmFirm, status: z.enum(["planned", "submitted", "assessment", "interview", "offer", "rejected", "closed", "joined"]).describe("submitted means pending"), cycle: crmCycle })],
  crm_applied: ["read", "Whether he already applied, with every role at the firm sorted by fit, and how many applications are left. Use it before suggesting one. If unclear, ask him.", { firm: crmFirm, ...crmSome({ role: crmRole, office: crmPlace.office, team: crmPlace.team, division: crmPlace.division, requisition: crmPlace.requisition, cycle: crmCycle }) }],
  crm_prep: ["read", "Interview preparation today: coming interviews, what to practice and why, open mistakes.", crmSome({ minutes: crmWhole(5, 120), ...crmSince })],
  crm_brief: ["read", "Everything for one interview: past rounds, what was asked, people he spoke with, research, stories that fit, what is missing.", crmSome({ firm: crmFirm, role: crmRole, application: crmApp })],

  crm_answer: ["save", "Saves his own answer to an open question. choice: one from the list, word for word. later: a day to ask again. words: when no choice fits.", { question: crmWords(200), ...crmSome({ choice: crmWords(200), later: crmDay, words: crmWords(1000) }), source: crmSource }],
  crm_log: ["save", "Saves one recruiting event: an application step, a message he sent, a reply, a note or a task. Pass every stated detail and never guess one. If it does not fit one saved record, a question is saved instead: ask him, then use crm_answer. Never record that he accepted or declined an offer, or a whole email. Dates are YYYY-MM-DD.", {
    event: z.enum(["stage", "sent", "reply", "note", "task"]),
    ...crmSome({
      ...crmPlace, person: crmPerson, stage: z.enum(["registered", "submitted", "receipt", "assessment", "case", "interview", "offer", "rejected", "withdrawn"]), round: z.enum(["first", "second", "final", "other"]).describe("A superday is final"), state: z.enum(["invited", "scheduled", "done", "canceled"]).describe("invited: no date yet. done: only if he says so"),
      day: crmDay.describe("When it happened, or when a task is due. Only if stated"), time: crmClock, due: crmDay.describe("A test's deadline"), test: crmWords(100, "A test's name"), priority: z.enum(["high", "normal", "low"]), is_new: crmNew, channel: z.enum(["email", "linkedin", "in_person", "phone"]), route: z.enum(["cold", "named", "introduction", "event", "existing"]).describe("named: he mentioned someone they both know"), note_kind: z.enum(["conversation", "advice", "personal", "asked", "next", "general"]).describe("next: to bring up"), text: crmWords(3000, "Summarized. For an interview, also what they asked"),
    }),
    source: crmSource,
  }],
  crm_chat: ["save", "Saves one conversation with one person: a call, a coffee or a meeting, past or planned. Call it once for each person. Only what he told you, in short sentences. Not for a job interview.", {
    person: crmPerson,
    ...crmSome({
      firm: crmFirm, day: crmDay.describe("Today if left out"), time: crmWords(40), place: crmWords(160), state: z.enum(["done", "scheduled", "canceled"]), purpose: z.enum(["networking", "mentoring", "peer"]), about: crmWords(6000, "What they talked about"), advice: crmList(2000, "They gave"), remember: crmList(1000, "Personal details"), asked: crmList(600, "Questions he asked"), bring_up: crmList(600, "Next time"), i_promised: crmPromise("By the owner"), they_promised: crmPromise("By them"), settled: z.array(z.string().max(12)).max(6).describe("Promises it settled"),
      introductions: z.array(z.object({ name: crmWords(120), firm: crmFirm.optional(), state: z.enum(["offered", "named", "made", "asked"]).optional().describe("named: only the name. made: put in touch") })).max(6), their_news: z.array(z.object({ what: crmWords(300), day: crmDay.optional(), kind: z.enum(["moved", "promoted", "firm", "deal", "personal", "date"]).optional() })).max(6), next_step: crmWords(300), next_day: crmDay, thanked: z.boolean(), is_new: crmNew, title: crmWords(160), in_common: crmWords(300), how_met: z.enum(["cold_email", "named_email", "introduction", "linkedin", "in_person", "event", "mentor", "existing", "program", "peer", "unclear"]), different_from: z.array(z.string().max(12)).max(4).describe("Similar people already saved"),
    }),
    source: crmSource,
  }],
  crm_relationship: ["save", "Saves one small thing about a relationship. pace: how often, a wait, or what someone is to him. moved: a new job. mentioned: their news was used. his_news: worth telling people. told: someone heard it. promise: new or settled.", {
    kind: z.enum(["pace", "moved", "their_news", "mentioned", "his_news", "told", "promise", "introduction", "address", "writing_rule"]),
    ...crmSome({
      person: crmPerson, firm: crmFirm, what: crmWords(1000, "The news, promise, address or rule"), day: crmDay, every: z.enum(["w4", "w6", "w8", "w12", "w26", "w52", "news", "never"]).describe("w4: every 4 weeks. news: only with news"), until: crmDay.describe("Wait until"), circle: z.enum(["mentor", "advocate", "alum", "peer", "colleague", "recruiter", "professor", "campus", "mentee", "friend", "contact"]), why: crmWords(400), to: crmWords(120, "The new firm, or who he meets"), title: crmWords(160, "The new title, or the rule's name"), news_kind: z.enum(["promoted", "firm", "deal", "personal", "date"]), yearly: z.boolean(), link: crmLink, words: crmWords(1500, "How he would say it, or how to apply the rule"), whose: z.enum(["his", "theirs"]), record: crmWords(12, "Such as P0001 or GN0001"),
      state: z.enum(["told", "skip", "kept", "dropped", "asked", "offered", "named", "made", "declined", "works", "old", "off"]),
    }),
    source: crmSource,
  }],

  // The last choice adds what interview practice needs. Together that is more than ChatGPT may accept.
  crm_prep_find: ["practice", "Looks up preparation records. id gives one in full.", crmSome({ what: z.enum(["topics", "questions", "mistakes", "stories", "interviews", "sessions", "progress"]), id: crmWords(12, "Such as VQ0012"), firm: crmFirm, application: crmApp, topic: crmWords(80), text: crmWords(100), asked: z.boolean().describe("Only from real interviews") }), true],
  crm_debrief: ["practice", crmDebrief, crmAfter],
  crm_practice: ["practice", "Starts a practice session or a mock interview. Picks the questions from his own record and returns them with what a good answer covers and the marking guide. You are the interviewer, in this chat. To open one he planned on the website, pass session.", crmSome({ session: crmWords(12, "Such as VS0004"), format: crmFormat, minutes: crmWhole(3, 120), kind: z.enum(["practice", "mock"]).describe("mock: no coaching in between"), firm: crmFirm, role: crmRole, application: crmApp, topic: crmWords(80, "Only one topic"), difficulty: crmWhole(1, 4, "4 is hard"), style: crmWords(200, "The interviewer's style"), source: crmSource })],
  crm_practice_log: ["practice", "Saves the answers from practice once, at the end, with your marks and any mistakes. It works out when each question comes back. Practice never counts as a real interview. Say honestly whether he had help. Leave out seconds unless they were measured.", { answers: z.array(z.object({ ...crmAnswer, ...crmMarks, help: z.enum(["alone", "hint", "shown"]).optional().describe("shown: he answered after seeing the solution"), hints: crmWhole(0, 20).optional(), confidence: crmWhole(1, 5, "How sure he said he was, before the mark").optional(), seconds: crmWhole(1, 7200).optional() })).min(1).max(40), ...crmSome({ session: crmWords(12, "The session from crm_practice"), overall: crmWords(2000, "How it went, in a few lines"), minutes_spent: crmWhole(1, 240), graded_by: z.enum(["me", "coach"]).describe("Only if the owner or a coach gave the marks"), day: crmDay, format: crmFormat, kind: z.enum(["practice", "mock"]), firm: crmFirm, application: crmApp }), source: crmSource }],
  crm_prep_save: ["practice", "Saves one smaller piece of preparation. question: for the bank. story: a draft from what he told you, with its evidence, never invented. research: about a firm, with its link and date. assignment: something to study. plan: what is known about an application's interviews. correct: he disagrees with a mark. finish: an assignment or a mistake is done. later: bring an item from crm_prep back on a day.", {
    kind: z.enum(["question", "story", "research", "assignment", "plan", "correct", "finish", "later"]),
    ...crmSome({ text: crmWords(1200, "The question, the finding or the assignment"), record: crmWords(80, "The record or item it is about"), topic: crmWords(80), firm: crmFirm, application: crmApp, day: crmDay.describe("Due date, or the day to bring it back"), why: crmWords(400), minutes: crmWhole(1, 600), difficulty: crmWhole(1, 4), question_kind: z.enum(["technical", "behavioral", "fit", "case", "market", "math", "pitch"]) }), ...crmKey, variant_of: crmWords(12, "Another version of this question").optional(),
    story: z.object(Object.fromEntries([["name", 120], ["place", 80], ["period", 80], ["situation", 1500], ["task", 1000], ["actions", 2500], ["result", 1500], ["lessons", 1500], ["numbers", 800], ["confirm", 1200], ["brief", 1500], ["full_text", 4000], ["follow", 1500], ["fits", 300], ["evidence", 1200]].map(([k, n]) => [k, crmWords(n).optional()]))).optional().describe("numbers: only with proof. confirm: what is still uncertain. brief: 30 seconds, in his own voice. evidence: where this comes from"), shows: z.array(z.string().max(40)).max(8).optional().describe("Qualities the story shows, as topics"),
    ...crmSome({ research_kind: z.enum(["overview", "division", "role", "format", "news", "deal", "culture"]), link: crmLink, published: crmDay, assignment_kind: z.enum(["study", "practice", "story", "case", "research", "clarify"]) }),
    plan: z.object({ track: z.enum(["credit", "restructuring", "banking", "research", "grants", "equity", "markets", "talent", "other"]).optional(), format: z.string().max(600).optional(), next: z.string().max(400).optional(), focus: z.array(z.string().max(300)).max(8).optional(), questions_to_ask: z.array(z.string().max(300)).max(8).optional(), already_discussed: z.array(z.string().max(300)).max(10).optional() }).optional(), score: crmWhole(0, 4, "The mark he thinks is right").optional(), never_happened: z.boolean().optional().describe("For finish: the mistake was recorded by error"), source: crmSource,
  }],
};
const crmLevels = ["none", "read", "save", "practice"], crmLevel = (grant) => Math.max(0, crmLevels.indexOf(grant.crm)), crmUses = (grant) => Object.entries(crmSet).filter(([, [level]]) => crmLevels.indexOf(level) <= crmLevel(grant)).map(([tool, [level, about, takes, looks]]) => [tool, level === "read" || !!looks, about, takes]);

export const crmText = (grant) => {
  const at = crmLevel(grant), read = at > 0, save = at > 1;
  if (crmTest)
    return "This is the JonahOS test copy. Every record in it is made up. Use it only when the owner mentions the test copy or asks to test the CRM. The owner's real memory is the separate JonahOS connector, so never save real notes here. " +
      (read ? "Its crm_ tools read the test CRM. Call them before answering a question about it. " : "") + (save ? "When the owner asks to log something there, save it once with crm_log, then say in one line what was saved. " : "");
  return (read ? "the owner's recruiting CRM is here too. It is the only current record of his applications, contacts, chats, interviews and deadlines. The large recruiting workbook from before it is an archive: never read it for current facts, and never write to it. Call the crm_ tools before answering. For who to write to, use crm_keep_in_touch. Before drafting any message, call crm_outreach. For interview preparation, start with crm_prep or crm_brief. The CRM never contacts anyone. " : "") +
    (save ? "When he tells you about a conversation, save it with crm_chat, once for each person. " + (at > 2 ? "After a real interview, use crm_debrief. " : "A real interview is a step in crm_log, with what they asked in text. ") + "Anything else that happened in recruiting goes in with crm_log, one call for each event. Then say in one line what was saved, or what was asked instead. Never write recruiting facts to a spreadsheet when these tools are here. Preferences, decisions and project handoffs still belong in memory. " : "") +
    (at > 2 ? "For practice, use crm_practice, then crm_practice_log. Never mix practice with real interviews. " : "");
};
// What an assistant is shown: the names, the kinds and the words, without the limits.
const crmLean = (t) => {
  // Use Zod 4's public types for the advertised schema. The original full schema
  // still validates each call before it can reach the CRM service.
  let plain = t;
  if (t instanceof z.ZodOptional) plain = crmLean(t.unwrap()).optional();
  else if (t instanceof z.ZodArray) plain = z.array(crmLean(t.element));
  else if (t instanceof z.ZodObject) plain = z.object(Object.fromEntries(
    Object.entries(t.shape).map(([k, v]) => [k, crmLean(v)])
  ));
  else if (t instanceof z.ZodNumber) plain = z.number();
  else if (t instanceof z.ZodString) plain = z.string();
  return t.description && plain !== t ? plain.describe(t.description) : plain;
};
// One entry on each line, so that a chat which shortens a long answer cuts between two entries.
const crmLines = (o) => (o && typeof o === "object" && !Array.isArray(o) ? `{${Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `\n${JSON.stringify(k)}:${Array.isArray(v) && v.length ? `[\n${v.map((x) => JSON.stringify(x)).join(",\n")}]` : JSON.stringify(v)}`).join(",")}\n}` : JSON.stringify(o));
export function crmTools(server, env, grant) {
  for (const [tool, looks, description, takes] of crmUses(grant)) {
    const shown = Object.fromEntries(Object.entries(takes).map(([k, v]) => [k, crmLean(v)])), whole = z.object(takes);
    server.registerTool(tool, { description, inputSchema: shown, annotations: { readOnlyHint: looks, ...(!looks && { destructiveHint: false }), openWorldHint: false } }, async (args) => {
      const given = whole.safeParse(args);
      if (!given.success) return { content: [{ type: "text", text: JSON.stringify({ error: `Nothing was saved. ${given.error.issues.slice(0, 4).map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ")}.` }) }], isError: true };
      try {
        const r = await env.CRM.call(tool.slice(4), given.data, grant.client);
        return { content: [{ type: "text", text: r.ok ? crmLines(r.data) : JSON.stringify({ error: r.error }) }], isError: !r.ok };
      } catch {
        return { content: [{ type: "text", text: "The CRM did not answer. Nothing was saved." }], isError: true };
      }
    });
  }
}
// The list of tools without what says nothing: the same address on every tool, and limits that are no
// limit. Every tool still checks what it is given. Answers of any other kind pass through untouched.
export async function crmShort(res) {
  if (!res.headers.get("Content-Type")?.includes("application/json")) return res;
  const text = await res.text(), clean = (x) => (Array.isArray(x) ? x.map(clean) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([k, v]) => !(k === "$schema" || (k === "additionalProperties" && v === false) || (k === "minLength" && v === 1) || (k === "maximum" && v === Number.MAX_SAFE_INTEGER))).map(([k, v]) => [k, clean(v)])) : x);
  if (!text.startsWith('{"result":{"tools":[')) return new Response(text, res);
  const all = JSON.parse(text);
  for (const t of all.result.tools) t.inputSchema = clean(t.inputSchema);
  return new Response(JSON.stringify(all), res);
}
