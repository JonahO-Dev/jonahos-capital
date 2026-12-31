// Every kind of record, defined once. The database, the website, the assistants
// and the tests all read this file, so they cannot drift apart.
//
// "one" names what may exist only once. "ever" also counts archived records, so an
// email that was undone is not recorded again.
const text = (label, max = 160, more) => ({ label, as: "text", max, ...more });
const long = (label, max = 4000, more) => ({ label, as: "long", max, ...more });
const pick = (label, values, more) => ({ label, as: "pick", values, ...more });
const date = (label, more) => ({ label, as: "date", ...more });
const time = (label, more) => ({ label, as: "time", ...more });
const num = (label, min, max, more) => ({ label, as: "num", min, max, ...more });
const yes = (label, more) => ({ label, as: "yes", ...more });
const link = (label, to, more) => ({ label, as: "link", to, ...more });
const need = { need: true };
// Added in version 0.2.0. Every addition is optional, so version 0.1.0 can still run
// on the same database. Older backups are read with the fields they were made with.
const v2 = { since: 2 };
// Added in version 0.3.0, for real records: where each fact came from, how exact its date is,
// what to bring up next time, and what a firm or a role still needs.
const v3 = { since: 3 };
// Added in version 0.5.0, for interview preparation. All of it is in new tables, so version 0.4.1 can
// still run on the same database.
// Added in version 0.6.0, for keeping in touch. New tables again, for the same reason.
const kin = { since: 5 };
const source = { source: text("Source", 500, v3) };
const dated = { dated: pick("Date is", ["exact", "by"], v3) };
export const SCHEMA = 5;
// Kept by the rules. People and assistants cannot set these directly.
const kept = { kept: true };

// How sure we are. An estimate or an AI inference never shows as a deadline.
const CERTAIN = ["confirmed", "reported", "estimated", "inferred"];
// Interview preparation is sent to the website only when he opens it. "slow" marks long wording that
// is fetched when one record is opened, so thousands of answers stay quick to list.
const prep = { since: 4, set: "prep" }, slow = { slow: true };
const HELPERS = ["claude", "chatgpt", "gemini"];
// The parts of an answer that are marked, from 0 to 4.
export const MARKS = ["technical", "reasoning", "structure", "communication", "judgment"];
export const MISTAKES = ["knowledge", "concept", "calculation", "formula", "assumption", "downside", "communication", "structure", "length", "speed", "application", "incomplete", "behavioral"];
export const TRACKS = ["credit", "restructuring", "banking", "research", "grants", "equity", "markets", "talent", "other"];
const mark = (label) => num(label, 0, 4);
// How often to be in touch, in weeks. The last two have none.
export const EVERY = { w4: 4, w6: 6, w8: 8, w12: 13, w26: 26, w52: 52, news: null, never: null };
export const CIRCLES = ["mentor", "advocate", "alum", "peer", "colleague", "recruiter", "professor", "campus", "mentee", "friend", "contact"];

export const TYPES = {
  firm: {
    table: "firms", code: "F", name: "Firm",
    fields: {
      name: text("Name", 120, need),
      kind: pick("Kind", ["bulge", "elite", "middle", "bank", "boutique", "credit", "equity", "hedge", "asset", "company", "program", "school", "public", "other"]),
      tier: num("Tier", 1, 3),
      parent: link("Part of", "firm"),
      cap: num("Applications allowed per cycle", 1, 20),
      aliases: text("Other names, separated by commas", 400),
      notes: long("Notes"),
      why: long("Why it is on the list", 1200, v3),
      offices: text("Offices to focus on", 200, v3),
      groups: text("Groups that fit", 300, v3),
      target: num("People to know before it opens", 0, 30, v3),
      ...source,
    },
  },
  person: {
    table: "people", code: "C", name: "Person",
    fields: {
      name: text("Name", 120, need),
      firm: link("Firm", "firm"),
      title: text("Title"),
      team: text("Group"),
      office: text("Office", 80),
      seniority: pick("Seniority", ["student", "analyst", "associate", "vp", "director", "md", "partner", "recruiter", "other"]),
      connection: text("What you share", 300),
      origin: pick("How you met", ["cold_email", "named_email", "introduction", "linkedin", "in_person", "event", "mentor", "existing", "interview", "program", "peer", "unclear"], need),
      strength: pick("Relationship", ["prospect", "contacted", "responded", "warm", "strong"], need),
      contact: pick("Outreach", ["open", "paused", "stop"], need),
      remember: long("Worth remembering", 2000),
      next: text("Next step", 300),
      next_day: date("Next step by"),
      last_day: date("Last contact"),
      notes: long("Notes"),
      priority: pick("Priority", ["high", "normal", "low"], v3),
      origin_note: text("How you met, in more detail", 400, v3),
      origin_sure: pick("How sure is that", CERTAIN, v3),
      verify: text("Still to verify", 400, v3),
      ...source,
    },
  },
  job: {
    table: "jobs", code: "J", name: "Past job",
    fields: {
      person: link("Person", "person", need),
      firm: link("Firm", "firm"),
      firm_name: text("Firm name", 120),
      title: text("Title"),
      began: date("From"),
      ended: date("To"),
    },
  },
  contact: {
    table: "contacts", code: "K", name: "Contact detail",
    one: { by: "value", and: ["kind"], say: "That contact detail is already saved." },
    fields: {
      person: link("Person", "person", need),
      kind: pick("Kind", ["email", "linkedin", "phone", "other"], need),
      value: text("Detail", 300, need),
      status: pick("Status", ["unverified", "works", "bounced", "old"], need),
    },
  },
  tie: {
    table: "ties", code: "X", name: "Shared background",
    fields: {
      person: link("Person", "person", need),
      name: text("Name", 120, need),
      kind: pick("Kind", ["school", "club", "program", "hometown", "employer", "other"], need),
      note: text("Detail", 160, v3),
    },
  },
  cycle: {
    table: "cycles", code: "Y", name: "Recruiting cycle",
    fields: {
      name: text("Name", 80, need),
      kind: pick("Kind", ["summer", "full_time", "off_cycle", "other"], need),
      active: yes("Active"),
    },
  },
  role: {
    table: "roles", code: "R", name: "Role",
    one: { by: "requisition", and: ["firm", "office"], say: "That requisition number is already saved for this firm and office." },
    fields: {
      firm: link("Firm", "firm", need),
      cycle: link("Cycle", "cycle"),
      name: text("Role", 160, need),
      kind: pick("Kind", ["job", "program", "event", "competition", "campus"], need),
      division: text("Division"),
      team: text("Group"),
      office: text("Office", 80),
      requisition: text("Requisition number", 80),
      url: text("Link", 500, { web: true }),
      eligible: pick("Eligible", ["yes", "no", "unclear"], need),
      why: text("Eligibility note", 300),
      fit: num("Fit with credit and banking", 0, 3),
      value: num("Strategic value", 0, 3),
      prep: num("Preparation needed", 0, 3),
      notes: long("Notes"),
      rolling: pick("Reviewed on a rolling basis", ["yes", "no", "unclear"], v3),
      seen_day: date("Last checked", v3),
      plan: long("Preparation", 2000, v3),
      ...source,
    },
  },
  role_date: {
    table: "role_dates", code: "D", name: "Date",
    fields: {
      role: link("Role", "role", need),
      kind: pick("Kind", ["opens", "deadline", "target", "event"], need),
      day: date("Date", need),
      at: time("Time", { on: "day" }),
      zone: text("Employer time zone", 60),
      certainty: pick("Certainty", CERTAIN, need),
      note: text("Note", 300),
      ...source,
    },
  },
  application: {
    table: "applications", code: "A", name: "Application",
    one: { by: "role", and: [], say: "This role already has an application." },
    fields: {
      role: link("Role", "role", need),
      status: pick("Status", ["planned", "submitted", "assessment", "interview", "offer", "rejected", "closed", "joined"], { ...need, ...kept }),
      route: pick("Route", ["cold", "warm", "unknown"], need),
      sent_day: date("Submitted", kept),
      next: text("Next step", 300),
      next_day: date("Next step by"),
      notes: long("Notes"),
      ...source,
    },
  },
  stage: {
    table: "stages", code: "E", name: "Stage",
    one: { by: "mail", and: ["application", "stage"], ever: true, say: "That email was already recorded." },
    // Two talks in one round on one day are told apart by their times.
    fields: {
      application: link("Application", "application", need),
      stage: pick("Stage", ["interest", "registered", "submitted", "receipt", "assessment", "case", "interview", "offer", "accepted", "declined", "rejected", "withdrawn", "expired", "selected", "attended"], need),
      round: pick("Round", ["first", "second", "final", "other"]),
      day: date("Date", need),
      at: time("Time", { on: "day" }),
      state: pick("State", ["invited", "scheduled", "done", "canceled"], need),
      certainty: pick("Certainty", CERTAIN, need),
      mail: text("Mail key", 80),
      note: text("Note", 600),
      ...dated,
      ...source,
    },
  },
  assessment: {
    table: "assessments", code: "S", name: "Assessment",
    fields: {
      name: text("Name", 120, need),
      provider: text("Provider", 80),
      state: pick("State", ["open", "done", "expired", "waived", "unclear"], need),
      due_day: date("Due"),
      due_at: time("Time due", { on: "due_day" }),
      done_day: date("Completed"),
      good_until: date("Result good until"),
      reuse: yes("Can be reused"),
      note: text("Note", 600),
      ...source,
    },
  },
  assessment_use: {
    table: "assessment_uses", code: "Z", name: "Assessment link",
    one: { by: "assessment", and: ["application"], say: "That assessment is already linked." },
    fields: {
      assessment: link("Assessment", "assessment", need),
      application: link("Application", "application", need),
    },
  },
  attempt: {
    table: "attempts", code: "O", name: "Outreach",
    one: { by: "mail", and: ["person"], ever: true, say: "That email was already recorded." },
    fields: {
      person: link("Person", "person", need),
      cycle: link("Cycle", "cycle"),
      channel: pick("Channel", ["email", "linkedin", "in_person", "phone", "other"], need),
      step: pick("Attempt", ["first", "fresh", "follow_up"], need),
      route: pick("Route", ["cold", "named", "introduction", "event", "existing", "unclear"], need),
      hook: text("Connection used", 300),
      day: date("Sent", need),
      delivery: pick("Delivery", ["sent", "bounced", "unknown"], need),
      mail: text("Mail key", 80),
      follows: link("Follows up on", "attempt", v2),
      subject: text("Subject", 200, v3),
      note: text("Note", 600, v3),
      ...source,
    },
  },
  reply: {
    table: "replies", code: "L", name: "Reply",
    one: { by: "mail", and: ["person"], ever: true, say: "That reply was already recorded." },
    fields: {
      person: link("Person", "person", need),
      attempt: link("Message they answered", "attempt"),
      kind: pick("Kind", ["personal", "automatic", "bounce"], need),
      day: date("Received", need),
      mail: text("Mail key", 80),
      note: text("Note", 600),
      // Without this, the latest reply counts as waiting for him until he writes or talks again.
      settled: yes("Answered, or needs no answer", v3),
      ...dated,
      ...source,
    },
  },
  meeting: {
    table: "meetings", code: "M", name: "Chat",
    fields: {
      name: text("Title", 160),
      purpose: pick("Purpose", ["networking", "interview", "mentoring", "program", "event", "peer"], need),
      came_from: pick("Came from", ["email", "introduction", "event", "linkedin", "in_person", "existing", "other", "unclear"], need),
      attempt: link("Message that led to it", "attempt"),
      application: link("Application", "application"),
      day: date("Date", need),
      at: time("Time", { on: "day" }),
      minutes: num("Minutes", 5, 600),
      state: pick("State", ["scheduled", "done", "canceled"], need),
      ...dated,
      place: text("Where", 160, v3),
      thanked: yes("Thank-you sent", v3),
      ...source,
    },
  },
  meeting_person: {
    table: "meeting_people", code: "W", name: "Attendee",
    one: { by: "meeting", and: ["person"], say: "They are already on this chat." },
    fields: {
      meeting: link("Chat", "meeting", need),
      person: link("Person", "person", need),
    },
  },
  note: {
    table: "notes", code: "N", name: "Note",
    fields: {
      kind: pick("Kind", ["conversation", "advice", "personal", "asked", "next", "general"], need),
      body: long("Note", 6000, need),
      day: date("Date"),
      person: link("Person", "person"),
      firm: link("Firm", "firm"),
      application: link("Application", "application"),
      meeting: link("Chat", "meeting"),
      ...source,
    },
  },
  intro: {
    table: "intros", code: "I", name: "Introduction",
    fields: {
      giver: link("Who offered", "person", need),
      other: link("Introduced to", "person"),
      other_name: text("Name, if not a contact yet", 120),
      // Giving him a name to write to is not an introduction. "made" means they were put in touch.
      state: pick("State", ["asked", "offered", "named", "made", "declined"], need),
      day: date("Date", need),
      made_day: date("Made"),
      note: text("Note", 600),
      ...source,
    },
  },
  support: {
    table: "support", code: "H", name: "Support",
    fields: {
      person: link("Person", "person", need),
      application: link("Application", "application"),
      kind: pick("Kind", ["offered", "flagged", "forwarded", "submitted"], need),
      day: date("Date"),
      note: text("Note", 600),
      ...source,
    },
  },
  promise: {
    table: "promises", code: "P", name: "Promise",
    fields: {
      person: link("Person", "person"),
      who: pick("Whose promise", ["me", "them"], need),
      what: text("What", 300, need),
      day: date("Made", need),
      follow_day: date("Follow up"),
      state: pick("State", ["open", "kept", "dropped"], need),
      ...source,
    },
  },
  task: {
    table: "tasks", code: "T", name: "Task",
    fields: {
      name: text("Task", 200, need),
      detail: long("Detail", 2000),
      due_day: date("Due"),
      due_at: time("Time due", { on: "due_day" }),
      kind: pick("Kind", ["deadline", "reminder", "follow_up", "portal"], need),
      state: pick("State", ["open", "done", "dropped"], need),
      level: pick("Priority", ["high", "normal", "low"], need),
      person: link("Person", "person"),
      application: link("Application", "application"),
      role: link("Role", "role"),
      firm: link("Firm", "firm"),
      ...source,
    },
  },
  // Keeping in touch. How often he wants to write to someone is his choice, and so is what they are to
  // him. A person without a plan gets the pace he wrote down for everyone he is close to.
  keep: {
    ...kin, table: "keeps", code: "GK", name: "Keeping in touch",
    one: { by: "person", and: [], say: "This person already has a plan." },
    fields: {
      person: link("Person", "person", need),
      circle: pick("What they are to you", CIRCLES),
      every: pick("How often", Object.keys(EVERY)),
      not_before: date("Not before"),
      wait: text("Why wait", 200),
      why: text("Why they matter to you", 400),
      ...source,
    },
  },
  // Something new with a person or at a firm: a new job, a deal, a day to remember.
  moment: {
    ...kin, table: "moments", code: "GM", name: "Their news",
    fields: {
      person: link("Person", "person"),
      firm: link("Firm", "firm"),
      kind: pick("Kind", ["moved", "promoted", "firm", "deal", "personal", "date"], need),
      what: text("What", 300, need),
      day: date("Date", need),
      yearly: yes("Comes back every year"),
      url: text("Link", 500, { web: true }),
      certainty: pick("Certainty", CERTAIN, need),
      spent: yes("Mentioned, or not needed"),
      ...source,
    },
  },
  // His own news, and who has heard it. Nothing is sent. He marks who he told.
  milestone: {
    ...kin, table: "milestones", code: "GN", name: "Your news",
    fields: {
      name: text("Your news", 160, need),
      day: date("Date", need),
      line: long("How you would say it", 800),
      application: link("Application", "application"),
      state: pick("State", ["open", "done"], need),
      ...source,
    },
  },
  told: {
    ...kin, table: "told", code: "GT", name: "Who knows",
    one: { by: "milestone", and: ["person"], say: "That is already noted for this person." },
    fields: {
      milestone: link("Your news", "milestone", need),
      person: link("Person", "person", need),
      state: pick("State", ["told", "skip"], need),
      day: date("Date"),
    },
  },
  // How he wants his messages written. An assistant reads these before it drafts anything.
  style: {
    ...kin, table: "styles", code: "GR", name: "Writing rule",
    one: { by: "name", and: [], say: "A rule with that name is already saved." },
    fields: {
      name: text("Rule", 120, need),
      rule: long("What to do", 1000, need),
      how: long("How to apply it", 1500),
      place: num("Order", 1, 200),
      off: yes("Not in use"),
      ...source,
    },
  },
  question: {
    table: "questions", code: "Q", name: "Question",
    // "about" names the event a question is for. The same event is only ever asked once,
    // whichever assistant notices it.
    one: { by: "about", and: [], say: "That question was already asked." },
    fields: {
      kind: pick("Kind", ["which_role", "same_person", "two_edits", "unread", "offer", "happened", "finished", "conflict", "missing", "origin"], need),
      prompt: text("Question", 400, need),
      detail: long("Detail", 2000),
      choices: long("Choices", 20000, kept),
      state: pick("State", ["open", "answered", "dismissed"], need),
      answer: text("Answer", 300),
      about: text("Event", 200, { ...v2, kept: true }),
      evidence: long("What is known", 2000, v2),
      level: pick("Priority", ["high", "normal", "low"], v2),
      by_day: date("Answer by", v2),
      person: link("Person", "person", v2),
      application: link("Application", "application", v2),
      // "Ask me later" keeps a question open and out of sight until that day.
      snooze_day: date("Ask again on", v3),
      topic: text("About", 40, v3),
      resolution: long("How it was settled", 1000, v3),
      ...source,
    },
  },
  // The original wording behind the records: an entry in the old log, a workbook row, an email's
  // subject and link. It is read only when he opens it, so it never slows the site down.
  proof: {
    table: "proofs", code: "B", name: "Evidence", since: 3, lazy: true,
    one: { by: "ref", and: [], say: "That evidence is already saved." },
    fields: {
      ref: text("Reference", 80, need),
      kind: pick("Kind", ["log", "row", "message", "page", "review"], need),
      label: text("What it is", 200, need),
      day: date("Date"),
      body: long("Text", 14000),
      url: text("Link", 500, { web: true }),
      person: link("Person", "person"),
      firm: link("Firm", "firm"),
      role: link("Role", "role"),
    },
  },
  // Interview preparation. A real interview (round) and practice (session) are different kinds of
  // record, and every answer belongs to exactly one of them. So practice can never be counted as an
  // interview, and a prepared question can never look like one that was asked.
  topic: {
    ...prep, table: "topics", code: "VT", name: "Topic",
    one: { by: "key", and: [], say: "That topic is already saved." },
    fields: {
      key: text("Short name", 40, { need: true, hide: true }),
      name: text("Name", 80, need),
      kind: pick("Kind", ["technical", "behavioral", "case", "market", "firm"], need),
      parent: link("Part of", "topic"),
      about: text("What it covers", 300),
    },
  },
  // What is known about one application's interviews, and how to prepare for them.
  process: {
    ...prep, table: "processes", code: "VP", name: "Interview plan",
    one: { by: "application", and: [], say: "This application already has an interview plan." },
    fields: {
      application: link("Application", "application", need),
      track: pick("Kind of interview", TRACKS, need),
      format: text("What is known about the format", 600),
      next: text("What is known about the next round", 400),
      focus: long("Practice first", 1500),
      ask: long("Questions to ask them", 1500),
      avoid: long("Already discussed, so do not repeat", 1500),
      checked_day: date("Last checked"),
      ...source,
    },
  },
  drill: {
    ...prep, table: "drills", code: "VQ", name: "Interview question",
    one: { by: "key", and: [], say: "That question is already in the bank." },
    fields: {
      text: long("Question", 1200, need),
      key: text("Key", 160, kept),
      kind: pick("Kind", ["technical", "behavioral", "fit", "case", "market", "math", "pitch"], need),
      topic: link("Topic", "topic", need),
      also: link("Second topic", "topic"),
      level: num("Difficulty, 1 to 4", 1, 4),
      minutes: num("Minutes to answer", 1, 60),
      firm: link("Only for this firm", "firm"),
      tracks: text("Only for these kinds of interview, separated by commas", 120),
      variant: link("Another version of", "drill"),
      origin: pick("Where it comes from", ["interview", "prepared", "program", "mine"], need),
      points: long("What a good answer covers", 2000),
      model: long("Model answer", 4000, slow),
      state: pick("State", ["active", "paused", "retired"], need),
      due_day: date("Show it again on"),
      ...source,
    },
  },
  session: {
    ...prep, table: "sessions", code: "VS", name: "Practice session",
    one: { by: "ref", and: [], ever: true, say: "That session was already saved." },
    fields: {
      kind: pick("Kind", ["practice", "mock"], need),
      format: pick("Format", ["technical", "behavioral", "mixed", "rapid", "resume", "credit_case", "equity_case", "superday", "firm", "drill"], need),
      state: pick("State", ["planned", "done", "dropped"], need),
      day: date("Date", need),
      minutes: num("Minutes planned", 1, 240),
      spent: num("Minutes it took, if measured", 1, 240),
      partner: pick("With", ["alone", ...HELPERS, "coach"], need),
      coach: link("Coach", "person"),
      meeting: link("Chat", "meeting"),
      application: link("Preparing for", "application"),
      level: num("Difficulty, 1 to 4", 1, 4),
      style: text("Interviewer style", 200),
      plan: text("Questions planned", 1500),
      rubric: text("Marking guide", 40),
      note: long("How it went overall", 2000),
      ref: text("Reference", 80, { hide: true }),
      ...source,
    },
  },
  // What survives of a real interview. It hangs on a step in the pipeline that is marked as done.
  round: {
    ...prep, table: "rounds", code: "VR", name: "Interview debrief",
    one: { by: "stage", and: [], say: "That interview already has a debrief." },
    fields: {
      stage: link("Interview", "stage", need),
      application: link("Application", "application", need),
      meeting: link("Chat with the interviewers", "meeting"),
      format: pick("Format", ["video", "phone", "in_person", "recorded", "written", "case", "superday", "unclear"], need),
      minutes: num("Minutes", 1, 600),
      record: pick("Best record of it", ["transcript", "notes", "memory", "messages", "none"], need),
      felt: pick("How it felt to you", ["strong", "good", "mixed", "poor", "unclear"]),
      felt_note: text("In your words", 600),
      covered: long("What was covered", 2000),
      gaps: long("What is missing", 1500),
      learned: long("What to take from it", 1500),
      ref: text("Reference", 80, { hide: true }),
      ...source,
    },
  },
  story: {
    ...prep, table: "stories", code: "VB", name: "Story",
    fields: {
      name: text("Name", 120, need),
      place: text("Experience", 80, need),
      period: text("When", 80),
      situation: long("Situation", 1500),
      task: long("Task", 1000),
      actions: long("What you did", 2500),
      result: long("Result", 1500),
      lessons: long("What you learned", 1500),
      numbers: long("Numbers with proof", 800),
      confirm: long("Still to confirm", 1200),
      brief: long("Short version", 1500),
      full_text: long("Full version", 4000),
      follow: long("Likely follow-up questions", 1500),
      fits: text("Roles and firms it suits", 300),
      state: pick("State", ["draft", "ready", "needs_facts", "retired"], need),
      evidence: long("Evidence", 1200),
      ...source,
    },
  },
  story_topic: {
    ...prep, table: "story_topics", code: "VC", name: "What a story shows",
    one: { by: "story", and: ["topic"], say: "That is already noted for this story." },
    fields: {
      story: link("Story", "story", need),
      topic: link("Shows", "topic", need),
      fit: num("How well, 1 to 3", 1, 3),
    },
  },
  answer: {
    ...prep, table: "answers", code: "VA", name: "Answer",
    one: { by: "round", and: ["drill"], say: "That question is already recorded for this interview." },
    fields: {
      drill: link("Question", "drill", need),
      round: link("Real interview", "round"),
      session: link("Practice session", "session"),
      day: date("Date", need),
      turn: num("Order", 1, 99),
      wording: pick("The question is", ["exact", "paraphrased", "subject"]),
      words: text("As it was asked", 600),
      said: long("What you answered", 6000, slow),
      result: pick("How it went, as far as you know", ["missed", "partly", "good", "strong", "unclear"]),
      help: pick("Help used", ["alone", "hint", "shown"], need),
      hints: num("Hints", 0, 20),
      confidence: num("How sure you were, 1 to 5", 1, 5),
      seconds: num("Seconds, if measured", 1, 7200),
      story: link("Story used", "story"),
      fix: long("Corrected reasoning", 2000, slow),
      better: long("Better answer", 4000, slow),
      next: text("Next exercise", 300),
      certainty: pick("Certainty", CERTAIN, need),
      ...source,
    },
  },
  // One person's or assistant's judgment. A later one never erases it.
  review: {
    ...prep, table: "reviews", code: "VG", name: "Assessment of an answer",
    fields: {
      answer: link("Answer", "answer"),
      session: link("Practice session", "session"),
      round: link("Real interview", "round"),
      grader: pick("Judged by", ["interviewer", "me", ...HELPERS, "coach"], need),
      rubric: text("Marking guide", 40),
      technical: mark("Technically correct"),
      reasoning: mark("Reasoning"),
      structure: mark("Structure"),
      communication: mark("Communication"),
      judgment: mark("Commercial judgment"),
      score: mark("Overall, 0 to 4"),
      day: date("Date", need),
      note: text("In short", 400),
      words: long("In full", 4000, slow),
      stands: pick("Does it stand?", ["yes", "disputed", "replaced"], need),
      why: text("Why it no longer stands", 400),
      certainty: pick("Certainty", CERTAIN, need),
      ...source,
    },
  },
  mistake: {
    ...prep, table: "mistakes", code: "VM", name: "Mistake",
    fields: {
      what: text("What went wrong", 300, need),
      kind: pick("Main cause", MISTAKES, need),
      also: text("Other causes, separated by commas", 200),
      topic: link("Topic", "topic"),
      drill: link("Question", "drill"),
      round: link("Real interview", "round"),
      severity: num("How much it matters, 1 to 3", 1, 3, need),
      basis: pick("How it is known", ["confirmed", "reported", "ai", "possible"], need),
      day: date("First seen", need),
      fix: long("Corrected reasoning", 2000, slow),
      next: text("Next exercise", 300),
      state: pick("State", ["open", "settled", "dropped"], need),
      ...source,
    },
  },
  slip: {
    ...prep, table: "slips", code: "VL", name: "Time a mistake happened",
    one: { by: "mistake", and: ["answer"], say: "That is already counted." },
    fields: {
      mistake: link("Mistake", "mistake", need),
      answer: link("Answer", "answer", need),
    },
  },
  casework: {
    ...prep, table: "casework", code: "VK", name: "Case study",
    fields: {
      name: text("Name", 160, need),
      kind: pick("Kind", ["credit", "equity", "merger", "lbo", "sourcing", "other"], need),
      origin: pick("Where it comes from", ["interview", "internship", "club", "program", "practice"], need),
      firm: link("Firm", "firm"),
      round: link("Real interview", "round"),
      session: link("Practice session", "session"),
      day: date("Date"),
      task: long("The task", 2000),
      part: text("Your part", 400),
      advice: long("What you recommended", 2000),
      risks: long("Risks and downside", 1500),
      numbers: long("Key numbers", 1500),
      lessons: long("What to take from it", 1500),
      outcome: text("Outcome", 300),
      url: text("Link", 500, { web: true }),
      ...source,
    },
  },
  // Research on a firm. News needs a link and a date, and everything says when it was last checked.
  fact: {
    ...prep, table: "facts", code: "VF", name: "Firm research",
    fields: {
      firm: link("Firm", "firm", need),
      role: link("Role", "role"),
      kind: pick("Kind", ["overview", "division", "role", "format", "news", "deal", "culture"], need),
      body: long("What it says", 1200, need),
      url: text("Link", 500, { web: true }),
      day: date("Published"),
      checked_day: date("Last checked", need),
      certainty: pick("Certainty", CERTAIN, need),
      ...source,
    },
  },
  assignment: {
    ...prep, table: "assignments", code: "VW", name: "Study assignment",
    one: { by: "about", and: [], say: "That is already on the list." },
    fields: {
      name: text("Name", 200, need),
      kind: pick("Kind", ["study", "practice", "story", "case", "research", "debrief", "clarify"], need),
      topic: link("Topic", "topic"),
      drill: link("Question", "drill"),
      mistake: link("Mistake", "mistake"),
      story: link("Story", "story"),
      application: link("Preparing for", "application"),
      due_day: date("Due"),
      minutes: num("Minutes", 1, 600),
      state: pick("State", ["open", "done", "dropped"], need),
      done_day: date("Finished"),
      snooze_day: date("Bring back on"),
      why: text("Why", 400),
      about: text("Reference", 120, { hide: true }),
      ...source,
    },
  },
};

// Order that keeps every link valid while loading or restoring.
export const ORDER = ["firm", "cycle", "person", "job", "contact", "tie", "role", "role_date", "application", "stage", "assessment", "assessment_use", "attempt", "reply", "meeting", "meeting_person", "note", "intro", "support", "promise", "task", "keep", "moment", "milestone", "told", "style", "question", "proof", "topic", "process", "drill", "session", "round", "story", "story_topic", "answer", "review", "mistake", "slip", "casework", "fact", "assignment"];
// What the website loads at once. The rest is fetched when it is opened.
export const SEEN = ORDER.filter((t) => !TYPES[t].lazy && !TYPES[t].set);
// Interview preparation, which the website fetches when he opens that page.
export const PREP = ORDER.filter((t) => TYPES[t].set === "prep");
// A record's number without its letters, and the kind of record an ID belongs to.
export const numberOf = (id) => +String(id).replace(/^[A-Z]+/, "");
const KIND = Object.fromEntries(ORDER.map((t) => [TYPES[t].code, t]));
export const typeOf = (id) => KIND[/^[A-Z]{1,2}(?=\d{4,}$)/.exec(id ?? "")?.[0]] ?? null;
export const typesAt = (v) => ORDER.filter((t) => (TYPES[t].since ?? 1) <= v);

// These steps can be ahead of him. Every other step has either happened or not.
export const AHEAD = ["assessment", "case", "interview"];
// An estimate or an AI inference is worth keeping, but it never changes a status or a count.
export const sure = (r) => ["confirmed", "reported"].includes(r.certainty);

// What each stage means for the application's status and color.
export const STAGES = {
  interest: { say: "Interested", status: "planned", rank: 0 },
  registered: { say: "Registered", status: "planned", rank: 1 },
  submitted: { say: "Submitted", status: "submitted", rank: 2 },
  receipt: { say: "Receipt confirmed", status: "submitted", rank: 3 },
  assessment: { say: "Assessment", status: "assessment", rank: 4 },
  case: { say: "Case study", status: "assessment", rank: 4 },
  interview: { say: "Interview", status: "interview", rank: 5 },
  offer: { say: "Offer received", status: "offer", rank: 6 },
  selected: { say: "Selected", status: "joined", rank: 6 },
  attended: { say: "Attended", status: "joined", rank: 7 },
  accepted: { say: "Offer accepted", status: "offer", end: true },
  declined: { say: "Offer declined", status: "closed", end: true },
  rejected: { say: "Rejected", status: "rejected", end: true },
  withdrawn: { say: "Withdrawn", status: "closed", end: true },
  expired: { say: "Closed without a result", status: "closed", end: true },
};

export const STATUSES = {
  planned: "Planned",
  submitted: "Pending",
  assessment: "Assessment",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  closed: "Closed",
  joined: "Taking part",
};

const WORDS = {
  vp: "VP", md: "MD", cold_email: "Cold email", named_email: "Email with a named connection", linkedin: "LinkedIn",
  in_person: "In person", existing: "Existing relationship", follow_up: "Follow-up", fresh: "Fresh resend",
  full_time: "Full time", off_cycle: "Off cycle", asked: "Question you asked",
  done: "Done", them: "Theirs", credit: "Private credit", equity: "Private equity", stop: "No more email",
  which_role: "Which role?", same_person: "Same person?", two_edits: "Two edits", unread: "Not yet read", offer: "Offer",
  happened: "Did it happen?", finished: "Is it finished?", conflict: "Two sources disagree", unclear: "Not sure", invited: "Invited, no date yet",
  warm: "Warm", cold: "Cold", first: "First round", second: "Second round", final: "Final round",
  bulge: "Bulge bracket", elite: "Elite boutique", middle: "Middle market", bank: "Bank", boutique: "Boutique", hedge: "Hedge fund", asset: "Asset manager",
  public: "Public sector", campus: "Campus job", next: "Bring up next time", named: "Named connection", by: "On or before", origin: "How did it start?", missing: "Missing detail",
  talent: "Talent and operations", grants: "Grants management", restructuring: "Restructuring and capital structure", banking: "Investment banking", research: "Equity research",
  knowledge: "Did not know it", concept: "Misunderstood the idea", calculation: "Calculation error", formula: "Could not recall the formula", assumption: "Wrong assumption", downside: "Did not consider the downside", length: "Too long", speed: "Too slow", application: "Knew it, but could not apply it", incomplete: "Left something out", behavioral: "Behavioral", technical: "Technical", mine: "Written by you", prepared: "Prepared for practice", program: "From a program",
  alone: "On your own", hint: "With a hint", shown: "After seeing the answer", missed: "Missed", partly: "Partly right", good: "Good", strong: "Strong", ai: "An assistant's view", possible: "Possible, not shown yet", coach: "Coach", interviewer: "Interviewer", me: "You",
  credit_case: "Private credit case", equity_case: "Equity research pitch", rapid: "Rapid fire", resume: "Résumé walkthrough", superday: "Superday", drill: "Short drill", needs_facts: "Needs facts", fit: "Fit and motivation", math: "Mental math", pitch: "Pitch", messages: "Messages only", memory: "What you remember", none: "Nothing yet", lbo: "LBO", settled: "Settled",
  row: "Workbook row", log: "Log entry", asked_for: "You asked for it", website: "You, on the website", chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", mail: "Email", sheet: "Google Sheet", setup: "Setup",
};
// The same word can mean two things in two kinds of record.
const HERE = {
  mistake: { behavioral: "Behavioral answer", communication: "Poor communication", structure: "No clear structure", confirmed: "Confirmed", reported: "You said so" }, promise: { me: "Yours" }, process: { equity: "Private equity", markets: "Sales and trading" },
  round: { recorded: "One-way video", written: "Written", case: "Case study", video: "Video call" }, casework: { equity: "Equity research", credit: "Credit" }, drill: { interview: "Asked in a real interview", case: "Case" }, fact: { deal: "Deal", news: "News" }, answer: { subject: "Only the subject is known", exact: "In the exact words" }, review: { yes: "Yes" }, session: { firm: "One firm" },
  attempt: { first: "First email", fresh: "Fresh resend", follow_up: "Follow-up" },
  intro: { asked: "You asked for it", offered: "Offered", named: "Gave you the name", made: "Introduced you", declined: "Declined" },
  support: { offered: "Offered to help", flagged: "Flagged your profile", forwarded: "Forwarded your résumé", submitted: "Submitted a referral" },
  keep: { mentor: "Mentor", advocate: "Speaks up for you", alum: "Alum", peer: "Peer", colleague: "Worked together", recruiter: "Recruiter", professor: "Professor", campus: "On campus", mentee: "You mentor them", friend: "Friend", contact: "Professional contact", w4: "Every 4 weeks", w6: "Every 6 weeks", w8: "Every 8 weeks", w12: "Every 3 months", w26: "Twice a year", w52: "Once a year", news: "Only with real news", never: "Leave alone" },
  moment: { moved: "New job", promoted: "Promotion", firm: "News at their firm", deal: "Deal", personal: "Personal", date: "Day to remember" }, told: { told: "Told", skip: "Not needed" },
  role: { event: "Event", program: "Program", job: "Job" }, role_date: { event: "Takes place", opens: "Opens", deadline: "Deadline", target: "Your target" }, dated: { exact: "Exact", by: "On or before" },
};
export const say = (code, type) => {
  if (code === null || code === undefined || code === "") return "";
  const known = HERE[type]?.[code] || (WORDS[code] ?? STAGES[code]?.say);
  if (known) return known;
  const s = String(code).replaceAll("_", " ");
  return s[0].toUpperCase() + s.slice(1);
};
export const columns = (type, v = SCHEMA) => ["id", ...Object.entries(TYPES[type].fields).filter(([, f]) => (f.since ?? 1) <= v).map(([k]) => k), "version", "archived", "updated_at"];

// What a list of records needs. Long wording is fetched when one is opened.
export const listed = (type, v = SCHEMA) => columns(type, v).filter((c) => !TYPES[type].fields[c]?.slow);

// A backup lists its values in order. One made by an older version is put in today's order.
export function current(file) {
  const from = file.format ?? 1;
  if (!Number.isInteger(from) || from < 1 || from > SCHEMA) throw new Error("That backup was made by a newer version of this site.");
  if (from === SCHEMA) return file;
  const tables = Object.fromEntries(typesAt(from).map((t) => {
    const was = columns(t, from), at = columns(t).map((c) => was.indexOf(c));
    return [t, (file.tables[t] ?? []).map((row) => at.map((i) => (i < 0 ? null : row[i] ?? null)))];
  }));
  return { ...file, format: SCHEMA, tables };
}

// Names compared without case, accents or punctuation.
const accented = /[^\x00-\x7f]/, folded = (s) => (accented.test(s) ? s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "") : s);
export const plain = (s) => folded(String(s ?? "").toLowerCase()).replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
export const squash = (s) => plain(s).replaceAll(" ", "");
