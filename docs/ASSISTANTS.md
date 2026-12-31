# Assistant reference

The optional connector exposes up to 18 CRM tools. This repository bundles the test implementation for fictional data. [Integration requirements and permission levels](integrations.md) describe what is available in each mode.

| Tool | For |
|---|---|
| `crm_today` | priorities, dates, replies due, introductions, open questions, and what email saved in the last two days |
| `crm_questions` | only the open questions. Small, and says when nothing is new |
| `crm_person` | everything to know before a call or a message |
| `crm_keep_in_touch` | who to write to now and why, who to leave alone, days coming up, and who should hear your news |
| `crm_outreach` | before any draft: whether now is a good moment, why, what you could say, earlier subjects, and your writing rules |
| `crm_find` | one firm in full, or applications by status |
| `crm_applied` | whether a role was already applied to, detail by detail |
| `crm_prep` | interview preparation for today: interviews ahead, what is due, weak topics, open mistakes, and a list for a morning message |
| `crm_brief` | everything for one interview, from the owner's own records, with what is missing |
| `crm_answer` | saves the owner's answer to one question |
| `crm_log` | a step, message sent, reply, note or task that was mentioned |
| `crm_chat` | a whole conversation in one save: what was said, advice, promises, introductions, their news and the next step |
| `crm_relationship` | one small thing: how often, a wait, a new job, news, who has heard it, a promise, an address or a writing rule |
| `crm_prep_find` | topics, questions, mistakes, stories, past interviews, sessions or progress, or one of them in full |
| `crm_practice` | starts a practice session or a mock interview: questions picked from the saved record, answer keys, and the marking guide |
| `crm_practice_log` | saves the answers, marks and mistakes of a session, once |
| `crm_debrief` | what happened in a real interview, from notes, a transcript or memory |
| `crm_prep_save` | one smaller piece: a question, a story draft, research, an assignment, a plan, a corrected mark, or "later" |

No tool sends an email, applies, answers an invitation, changes a calendar, or accepts or declines an offer.

An answer says when it is not certain. `crm_applied` returns `yes`, `no`, `unclear` or `unknown_firm` with the reason for each role.
`limit.unnamed` counts receipts that name no role. `ways_in` marks each one as recorded or only possible, and is the same list the
firm's page shows.

## Someone new, and firms or roles that are not saved yet

An assistant can add them, on purpose and once. It looks first. If nobody by that name is saved, it sends the same thing again with `is_new`,
the firm, and how they met. A name close to a saved one, such as Matt and Matthew with the same last name, is asked about instead. A receipt
that names a role in full, where every saved role at that firm has another name, starts an application without a question.

## Long notes and repeated steps

A step keeps up to 600 characters beside it. A longer text is kept whole, as a note on the application. When a planned interview is reported as
done, the accompanying note becomes a note as well. When a step was recorded already, the answer says that the new words were not saved, and
how to save them. Exact times are given back in the configured time zone, with its name.

## When an assistant is not sure

It saves only when every stated detail agrees with exactly one record. Anything else becomes one question, and nothing is changed.
The same event reported by two assistants, in other words or with more detail, stays one question. An answer given in one chat
closes it everywhere.

## Practicing and looking back

- **The assistant is the interviewer, and the CRM keeps the record.** `crm_practice` returns the questions with answer keys and the marking
  guide. The assistant asks them one at a time, marks each answer from 0 to 4, and saves once at the end with `crm_practice_log`. The CRM
  works out when each question comes back.
- **It must say how much help there was.** An answer after a hint or after seeing the solution is saved, and does not count as knowing it.
- **It must not dress up practice.** The practice tools cannot create an interview, and `crm_debrief` refuses one that is not marked as
  done in the pipeline.
- **It says how sure it is.** A question from a real interview is saved as exact, as a paraphrase, or as only the subject. Its own opinion
  of an answer is kept apart from what the interviewer said.
- **Two assistants, one record.** The same results sent twice, or by two of them, are saved once.
- **You can dispute a mark.** `crm_prep_save` with kind `correct` marks a judgment as disputed. It stops counting and stays in the history.

`crm_today` stays about deadlines. `crm_prep` is where practice lives, so a morning message can take one line from each.

## Emails the rules could not read

`crm_questions` and `crm_today` return them apart from the other questions, as `emails_to_read`: how many, and up to ten of them with
the firm, the day, the subject and the email's key. An assistant that can open the owner's email looks each one up, calls `crm_log`
with what it says and puts that key in `source`. The email then leaves the list, and `email_read` in the answer says so. If it holds no
news, `crm_answer` with "Nothing to save" closes it.

`crm_today` also has `email`, with the time of the last check, the newest email, and a warning when the text of emails has stopped
arriving, and `saved_from_email`, a list of what was saved in the last two days.
