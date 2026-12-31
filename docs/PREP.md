# Interview preparation

Version 0.5.0 keeps what happened in real interviews, what was practiced, and what to do next. It uses no AI service of its own. The
assistants the owner already has ask the questions and mark the answers, and the CRM decides what to ask, when, and what the marks mean.

## The rules it never breaks

1. **Practice is not an interview.** An answer belongs to one real interview or to one practice session, never to both. Practice never
   touches the pipeline, a count, a rate or a relationship.
2. **A prepared question is not a question that was asked.** Every starter question says *prepared*. Only the record of a real interview
   can show that a question was asked, and it says how exact the wording is: the exact words, a paraphrase, or only the subject.
3. **Only an interview that took place has a debrief.** The step must be done in the pipeline first. A further round is shown only when a
   step for it was saved.
4. **The interviewer, a coach, an assistant and the owner are kept apart.** Each mark says who gave it. For each answer the interviewer's
   view counts first, then a coach's, then the latest one that still stands.
5. **Nothing is made up.** A real answer, an interviewer's comment and a confirmed mistake need a source. A story needs evidence, and
   cannot be called ready while something in it is still to be confirmed. An assistant can only save a story as a draft.
6. **What is unknown is said.** A debrief has a field for what nobody remembers. No answers means "not practiced yet", never "weak".

## What is saved, and what is worked out

```mermaid
erDiagram
  APPLICATION ||--o| PROCESS : "has a plan"
  STAGE ||--o| ROUND : "is looked back on in"
  ROUND ||--o{ ANSWER : "real answers"
  SESSION ||--o{ ANSWER : "practice answers"
  DRILL ||--o{ ANSWER : "is answered in"
  TOPIC ||--o{ DRILL : covers
  ANSWER ||--o{ REVIEW : "is marked in"
  ROUND ||--o{ REVIEW : "gets feedback in"
  MISTAKE ||--o{ SLIP : "shows up in"
  ANSWER ||--o{ SLIP : contains
  STORY ||--o{ STORY_TOPIC : shows
  TOPIC ||--o{ STORY_TOPIC : "is shown by"
  ROUND ||--o{ CASEWORK : produced
  FIRM ||--o{ FACT : "is researched in"
  ASSIGNMENT }o--o| TOPIC : studies
```

These fourteen tables hold what happened. **Schedules, topic standing, open mistakes and readiness are worked out each time and never
stored.** Taking an answer back, or marking it again, therefore takes its whole effect back.

| Worked out | How |
|---|---|
| When a question comes back | the day after a miss, then after 3, 7, 14 and 30 days as good answers add up. Partly right comes back within 3 days |
| Help | an answer after a hint, or after seeing the solution, never moves a question further away and never counts as knowing it |
| Before an interview | a question on a topic it is likely to test comes back once more, two days before |
| A topic is *solid* | at least 3 different questions, good answers on 2 different days, 3 in 4 of them good, no open mistake |
| A mistake is *fixed* | two good answers alone, on different days, one of them to a different question. If it happens again, it is open again |
| How much a mistake weighs | how serious it is, how often it happened, whether it came up in a real interview, whether a coming interview tests it, how recent it is, and whether it was shown or is only possible |
| Readiness | how many of the topics this kind of interview tests were tested, and how that went. Under 10 answers, or under half the topics, it says "Too little practice to tell". It never predicts an offer |

Several causes on one mistake never make it several mistakes. The main cause is counted once, and the others are listed beside it.

## The page

| Section | For |
|---|---|
| Overview | the next interview, what is due, the mistakes that matter most, and what is still to write down |
| Interviews | one brief for each process: what it tests, the rounds so far, the people there, what they were already told, questions to ask, stories that fit, research, and what is missing |
| Today’s practice | questions by topic and time, answered on the page or in a chat |
| Mistakes | what went wrong, the right reasoning, the next exercise, and what would settle it |
| Topics | where each one stands and why |
| Question bank | the whole bank, with a mark on those that were really asked |
| Stories | drafts and ready stories, which qualities each shows, and who has heard it |
| Case studies | case work from interviews, clubs and internships |
| Mock interviews | sessions, planned and done |
| Progress | counts by week, by kind of question and by cause |

**Practice in a chat** copies a text that starts a session in ChatGPT, Claude or Gemini. It holds the questions with their numbers, the
marking guide and the rules, so an assistant that reaches the CRM can save the results itself. Nothing is sent from the page.

The page loads preparation only when Prep is opened, so the rest of the site is as quick as before.

## After a real interview

1. Mark the step as done in the pipeline, or tell an assistant that it happened. A task to write it down appears on Today and in Prep.
2. Open the interview under Prep and choose **Add what happened**, or tell an assistant. `crm_debrief` takes notes, a transcript or what
   is remembered.
3. A long transcript is summarized and named, never stored whole. The same one is recognized the second time, and later details add to it.
4. Mistakes become practice from the next day. If something was missed, the same idea comes back as another question.

## Where questions and marks come from

`crm/shared/starter.js` has 66 topics, nine kinds of interview with what each tests, and 69 original starter questions with an answer key.
The sums in them are checked by a test. The marking guide is called `guide-1`. A change to it gets a new name, so older marks keep the
guide they were made with.
