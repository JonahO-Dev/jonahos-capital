# How it fits together

```mermaid
flowchart TD
  you([You]) --> site[Website]
  you --> sheet[Google Sheet]
  chat([ChatGPT, Claude, Gemini]) --> jos[JonahOS connector]
  subgraph Cloudflare
    site --> crm[CRM Worker]
    jos -- private binding --> crm
    crm --> db[(CRM database)]
    jos --> mem[(JonahOS memory)]
  end
  sheet <-- every 15 minutes --> crm
  sheet -- backup attempt --> drive[Your Drive]
  drive -- emails already saved there --> mail[Email script, read only]
  mail -- a few lines, every half hour --> crm
```

One Worker holds the website, the rules and the database. Everything that changes a record goes through the same rules, whoever
asks: the website, the Sheet, the email script or an assistant. The reference connector has its own database for memory and a separate service binding to the CRM. See [integration boundaries](integrations.md).

## One definition, many uses

`crm/shared/model.js` defines each kind of record once. The database tables, the forms, the checks, the Sheet's columns, the
schema page and the tests are all made from it. `crm/shared/rules.js` decides what a save may do. The other files in `crm/shared/`
only read, so the website and an assistant get the same answer from the same function.

| File in `crm/shared/` | What it works out |
|---|---|
| `views.js` | priorities, dates, outreach credit, rounds, "have I applied?" |
| `network.js` | who is known at each firm, ways in, the map |
| `people.js` | the page to read before a call |
| `relations.js` | who to write to and why now, what could be said, the pace for each person, who should hear your news, and the text for a draft |
| `numbers.js` | follow-ups, cold and warm starts, comparisons |
| `pending.js` | the one queue of open questions |
| `sync.js` | what a row in the Sheet means |
| `mail.js` | what one recruiting email says |
| `budget.js` | how many applications each firm still allows, and which tests are open or can be used again |
| `prep.js` | what is due to practice, topic standing, open mistakes, briefs, readiness, and the text that starts practice in a chat |
| `prep-rules.js` | what must be true before preparation is saved |
| `starter.js` | the topics, the kinds of interview, and the starter questions |

## What happens in a save

```mermaid
sequenceDiagram
  participant A as Website, Sheet, email script or assistant
  participant R as Rules
  participant D as Database
  A->>R: changes, with a request number and the versions it saw
  R->>D: has this request been saved before?
  D-->>R: no
  R->>R: check fields, links, duplicates, dates, who may do this
  R->>D: one all-or-nothing batch: change, full versions, records
  D-->>A: saved, with the new versions
```

- A repeated request returns the first result and changes nothing.
- A save that saw an older version is refused and shown the newer one. The database itself refuses two saves that claim the
  same version, so two edits in the same instant cannot both win.
- Every version is kept whole. Undo writes the old one back as a new version. Records are archived, never deleted.
- An application's status is worked out from its dated steps. Nobody can type one in.
- Accepting or declining an offer needs the signed-in website and a second confirmation. No assistant can do it.

## Confirmed and guessed

Facts carry how sure they are (`confirmed`, `reported`, `estimated`, `inferred`), where they came from (`source`) and, when only the
latest possible date is known, `dated: by`. An estimate or an inference never changes a status, a count or a deadline. Ways in to
a firm are marked as recorded or possible, and the map draws only recorded links until possible ones are asked for.

## Answers that are worked out once

The morning list and the question feed are worked out once for each change and day, then kept as one row. The next reader gets that
row. An open page asks only for what was saved since it last looked. The old wording behind a record is sent only when it is opened.

## Reading only what a question needs

A question about one firm loads that firm, the firms above and below it, and what happened there. One about a person loads what bears
on that person. The rules do not know this. They ask for a kind of record, and when nobody loaded it they stop, everything is
loaded and the work starts over. Without that check a missing table would read as "nothing is saved". Tests compare these smaller
lookups with the same rules run on every record.

When the program starts it practises on a tiny invented CRM (`crm/src/warm.js`), so the first real request does not pay for
preparing the code. It reads and saves nothing.

## Interview preparation

```mermaid
flowchart TD
  real[Real interview, done in the pipeline] --> debrief[Debrief]
  debrief --> answers[Answers and marks]
  practice[Practice on the page or in a chat] --> answers
  answers --> calc{{Worked out each time}}
  calc --> due[What is due]
  calc --> weak[Mistakes and weak topics]
  calc --> ready[Readiness for each interview]
  due --> practice
  weak --> practice
```

Fourteen tables of their own hold interviews, questions, answers, marks, mistakes, stories, case work, research and assignments. No older
table changed, so an older version runs on the same database and never touches them. Practice cannot reach the pipeline, because no
calculation there reads a practice record. [PREP.md](PREP.md) has the rules.

`crm/src/coach.js` holds the seven assistant tools. For the daily list the database itself picks the last five answers to each question
and the mark that counts, so the work stays about the same size as the history grows.

## Relationships

Five tables of their own hold plans, news, who has heard it, and the writing rules. No older table changed. Who is due, and why, is worked out
from them and from the messages, chats, introductions, promises and applications that were there before. `crm/src/kin.js` holds the four
assistant tools. [RELATIONSHIPS.md](RELATIONSHIPS.md) has the rules.

One fact is often written down in two places: a step and its test, a test and the task to take it, or an ended application and what was still to
do for it. `rules.js` settles both in the same save, names what it dropped, and one undo takes all of it back.

## Reading an email

The Google script does not decide anything. It asks the CRM which words matter, leaves out everything else, and sends one email at a
time. `mail.js` says what the email means. `crm/src/mail.js` looks for the application it belongs to, with the same matching that
answers "have I applied?", and saves, asks or does nothing. Each email has a permanent key, so the same one sent twice changes nothing.
Better rules reach the script by themselves, because it asks for them on every run. `docs/EMAIL.md` has the details.

## Who can reach what

| Door | Opens with | Can do |
|---|---|---|
| Website | the owner key, typed at sign-in | everything |
| `/sync` | the Sheet key, made on the website | the Sheet's rows only. No offers, no settings |
| `/mail` | the email key, made on the website | add what an email says, and read who is in the CRM, with their addresses and recent subjects. No decisions on offers, no settings |
| Private binding | only Workers in the same account | the assistant tools, by the permission given in JonahOS |

The owner key is stored as a secret. Of the Sheet key and the email key only a fingerprint is kept, and each opens its own door and no
other. Keep keys out of code and URLs. The local demo prints a temporary sign-in key to the terminal.
