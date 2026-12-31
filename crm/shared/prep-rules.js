// What must be true of interview preparation, whoever saves it. The main point: what really happened
// in an interview, and what was only practice, are never mixed up.
import { MARKS, MISTAKES, TRACKS, TYPES, plain, say } from "./model.js";

export const keyOf = (text) => plain(text).slice(0, 160);
export const slug = (name) => plain(name).replaceAll(" ", "-").slice(0, 40);
const REAL = ["interview", "assessment", "case"];

// Worked out from what was given, before anything is checked.
export function fillPrep(type, set, today, now) {
  if (type === "drill" && set.text) set.key = keyOf(set.text);
  if (type === "drill" && set.tracks) set.tracks = [...new Set(String(set.tracks).split(",").map((x) => x.trim().toLowerCase()).filter(Boolean))].join(", ");
  if (type === "topic" && !now && set.name && !set.key) set.key = slug(set.name);
  if (type === "mistake" && set.also) set.also = [...new Set(String(set.also).split(",").map((x) => x.trim()).filter(Boolean))].join(", ");
  if (type === "assignment" && set.state) set.done_day = set.state === "done" ? set.done_day ?? now?.done_day ?? today : null;
}

export async function checkPrep({ type, id, before, after: x }, { get, where, moved, today, no }) {
  const ahead = x.day && x.day > today;
  if (type === "answer") {
    if (!!x.round === !!x.session) no("An answer belongs to one real interview or to one practice session, never to both.", "session");
    if (moved("day") && ahead) no("Date: that day is still ahead.", "day");
    const round = await get("round", x.round), session = await get("session", x.session);
    if (round) {
      if (!x.wording) no("Say how exact the question is: the exact words, a paraphrase, or only the subject.", "wording");
      if (x.wording === "subject" && !x.words) no("Write down the subject that came up.", "words");
      if (!x.source) no("Source: say where this comes from. Nothing from a real interview is saved without it.", "source");
      if (x.help !== "alone") no("Help belongs to practice. In a real interview you were on your own.", "help");
      if (moved("day", "round")) { const step = await get("stage", round.stage); if (step && step.day !== x.day) no("Date: use the day of the interview.", "day"); }
    } else {
      if (x.wording || x.words) no("Only a real interview has the words as they were asked.", "words");
      if (session?.state === "dropped") no("That session was dropped.", "session");
    }
  }
  if (type === "round") {
    const step = await get("stage", x.stage), chat = await get("meeting", x.meeting);
    if (step && step.application !== x.application) no("That interview belongs to another application.", "stage");
    if (step && !REAL.includes(step.stage)) no("Only an interview, an assessment or a case study can have a debrief.", "stage");
    if (step && step.state !== "done") no("That interview is not marked as done, so there is nothing to look back on yet.", "stage");
    if (chat && moved("meeting") && (chat.purpose !== "interview" || chat.state !== "done")) no("Choose the interview itself, once it has happened.", "meeting");
    if (x.ref && moved("ref") && (await where("round", "ref", x.ref, true)).some((r) => r.id !== id)) no("That transcript or debrief was already saved.", "ref");
    if (!x.source) no("Source: say where this comes from.", "source");
  }
  // A step that has a debrief stays an interview that happened, and it is not archived from under it.
  if (type === "stage" && before && (moved("state", "stage", "application") || x.archived)) {
    const [r] = await where("round", "stage", id);
    if (r && (x.archived || x.state !== "done" || !REAL.includes(x.stage) || x.application !== r.application)) no("This interview has a debrief under Prep. Archive the debrief first.", "state");
  }
  if (type === "session") {
    if (moved("state", "day") && x.state === "done" && ahead) no("That date is still ahead. Save it as planned.", "day");
    if (x.meeting && moved("meeting") && (await get("meeting", x.meeting))?.purpose === "interview") no("That was a real interview. Save it as a debrief, not as practice.", "meeting");
  }
  if (type === "review") {
    if ([x.answer, x.session, x.round].filter(Boolean).length !== 1) no("Say what is judged: one answer, one session or one interview.", "answer");
    const a = await get("answer", x.answer);
    if (x.grader === "interviewer") {
      if (!(x.round || a?.round)) no("Only a real interview has an interviewer. For practice, choose the coach or the assistant.", "grader");
      if (!x.source || !(x.note || x.words)) no("An interviewer's feedback needs what they said and where that is written down.", "words");
    }
    if (x.answer && x.score === null) no("Give an overall mark from 0 to 4.", "score");
    if (moved("day") && ahead) no("Date: that day is still ahead.", "day");
    if (x.stands !== "yes" && !x.why) no("Say why it no longer stands.", "why");
  }
  if (type === "mistake") {
    const extra = (x.also ?? "").split(", ").filter(Boolean), odd = extra.find((k) => !MISTAKES.includes(k));
    if (odd) no(`Other causes: choose from ${MISTAKES.map((k) => say(k, "mistake").toLowerCase()).join(", ")}.`, "also");
    if (extra.includes(x.kind)) no("The main cause is listed twice.", "also");
    if (moved("day") && ahead) no("First seen: that day is still ahead.", "day");
    if (x.basis === "confirmed" && !x.source) no("A confirmed mistake needs its source.", "source");
  }
  if (type === "slip" && moved("mistake", "answer")) { const a = await get("answer", x.answer), m = await get("mistake", x.mistake); if (a && m && a.day < m.day) no("That answer is older than the mistake. Move the mistake's first day back.", "answer"); }
  if (type === "story" && x.state === "ready") {
    const lacks = [["situation", "the situation"], ["actions", "what you did"], ["result", "the result"], ["evidence", "the evidence"]].filter(([k]) => !x[k]).map(([, w]) => w);
    if (lacks.length) no(`Before a story is ready, add ${lacks.join(", ")}.`, "state");
    if (x.confirm) no("Something in this story is still to be confirmed. Settle that, or keep it as a draft.", "confirm");
  }
  if (type === "fact") {
    if (!x.url && !x.source) no("Firm research needs a link or a source.", "url");
    if (["news", "deal"].includes(x.kind) && !(x.url && x.day)) no("News needs its link and the day it was published.", "url");
    if (moved("checked_day") && x.checked_day > today) no("Last checked: that day is still ahead.", "checked_day");
    if (moved("day") && ahead) no("Published: that day is still ahead.", "day");
  }
  if (type === "topic" && x.parent && moved("parent") && ((await get("topic", x.parent))?.parent || (await where("topic", "parent", id)).length)) no("Topics have two levels. Choose a main topic.", "parent");
  if (type === "drill" && x.tracks && moved("tracks") && x.tracks.split(", ").some((t) => !TRACKS.includes(t))) no(`Choose from ${TRACKS.join(", ")}.`, "tracks");
  // The bank says a question was asked in an interview only when an interview record shows it.
  if (type === "drill" && x.origin === "interview" && moved("origin") && !(await where("answer", "drill", id)).some((a) => a.round && a.wording !== "subject")) no("Nothing shows that this was asked in a real interview. Add it to that interview's debrief, or mark it as prepared.", "origin");
}

// What follows. A new judgment by the same person or assistant takes the place of their earlier one,
// which stays in the history. Answering a planned session means it took place.
export async function followPrep({ type, id, before, after: x }, { get, where, patch }) {
  if (x.archived) return;
  if (type === "review" && !before && x.answer && x.stands === "yes") for (const r of await where("review", "answer", x.answer)) if (r.id !== id && r.grader === x.grader && r.stands === "yes") await patch("review", r.id, { stands: "replaced", why: "A newer one took its place" });
  // The same mistake again opens it again.
  if (type === "slip" && !before) { const m = await get("mistake", x.mistake); if (m?.state === "settled") await patch("mistake", m.id, { state: "open" }); }
  if (type === "answer" && !before && x.session) { const s = await get("session", x.session); if (s?.state === "planned") await patch("session", s.id, { state: "done", day: x.day }); }
}

const cut = (s, n = 70) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s ?? "");
export async function headPrep({ type, before, after: x }, get, verb) {
  const asked = async (id) => cut((await get("drill", id))?.text);
  if (type === "answer") return `${verb === "Added" ? (x.round ? "Interview question" : "Practice answer") : `${verb} answer`}: ${await asked(x.drill)}`;
  if (type === "review") return x.answer ? `${before && x.stands === "disputed" ? "Disputed" : verb} assessment: ${await asked((await get("answer", x.answer))?.drill)}` : `${verb} ${x.grader === "interviewer" ? "feedback from the interviewer" : "assessment"}`;
  if (type === "round") { const role = await get("role", (await get("application", x.application))?.role); return `${verb} interview debrief: ${(await get("firm", role?.firm))?.name ?? "an interview"}`; }
  if (type === "process") { const role = await get("role", (await get("application", x.application))?.role); return `${verb} interview plan: ${(await get("firm", role?.firm))?.name ?? "an application"}`; }
  if (type === "session") return `${verb === "Added" ? (x.state === "planned" ? "Planned" : "Finished") : verb} ${say(x.kind).toLowerCase()} session: ${say(x.format, "session").toLowerCase()}`;
  if (type === "slip") return `${verb} a repeat of a mistake`;
  if (type === "story_topic") return `${verb} what a story shows`;
  if (type === "fact") return `${verb} research on ${(await get("firm", x.firm))?.name ?? "a firm"}`;
  if (type === "assignment") return x.state === "done" && before?.state !== "done" ? `Finished: ${x.name}` : `${verb} assignment: ${x.name}`;
  return `${verb} ${TYPES[type].name.toLowerCase()}: ${cut(x.what ?? x.text ?? x.name)}`;
}
