# Relationships

Version 0.6.0 answers one question every week: who should hear from you, why now, and what could you say? Every line on the page comes from
a record you can open. It never contacts anyone.

## The rules it never breaks

1. **Nothing is sent.** Not from the website, the Sheet or an assistant. A draft is a text to read, change and send yourself.
2. **Nobody gets a score.** People are listed in groups, closest first, with the reason beside the name.
3. **A reason to write is not something to say.** Someone who is due while nothing is new stands apart, under "Due, with nothing to say yet".
4. **Your own limits come first.** Nobody who asked for no more email, no third message without an answer, and at least 14 days for someone
   to answer the last one. What you owe is the exception: an answer, a thank-you or a promise is shown at any time.
5. **What is uncertain says so.** News that is not confirmed carries "Not confirmed, so check first".
6. **Open offers and other firms' rounds stay yours.** They are never suggested as something to mention. An accepted offer is.

## What is saved, and what is worked out

```mermaid
erDiagram
  PERSON ||--o| KEEP : "has a plan"
  PERSON ||--o{ MOMENT : "has news"
  FIRM ||--o{ MOMENT : "has news"
  MILESTONE ||--o{ TOLD : "was heard by"
  PERSON ||--o{ TOLD : "heard"
  APPLICATION |o--o{ MILESTONE : "led to"
```

| Table | What it holds |
|---|---|
| `keeps` | your plan for one person: what they are to you, how often, not before a day, and why they matter |
| `moments` | their news: a new job, a promotion, a deal, a day that comes back every year |
| `milestones` | your news, and how you would say it |
| `told` | who has heard it, or need not |
| `styles` | your writing rules, in your order |

**Who is due, why, and what could be said are worked out each time and never stored.** Logging a message therefore takes someone off the list
at once, and undoing it puts them back.

## Who shows up this week

| Group | Reasons, in this order |
|---|---|
| You owe them | they wrote last, you talked and nothing says you thanked them, a promise of yours that is due |
| Tell them how it went | someone who introduced you, helped with an application or gave advice on it, and has not heard the outcome. Someone close at a firm where you applied in the last 21 days, or where something has happened since |
| A good moment | their news, a day you set for the next step, a promise of theirs you meant to look at |
| It has been a while | longer than the pace you set, and there is something to say |

Each person stands once, with every reason. A campus job or a program is not something its staff need to be told about. Something older than
120 days is no longer offered as news.

**How often.** Without a plan of your own, strong relationships come back every 6 weeks and warm ones every 8. That is your rule of four to
eight weeks, or when there is real news. Each person can have another pace, only real news, or none.

**What you could say** comes from notes you marked to bring up, your next step for them, and your own news that they have not heard.

## The page

| Part | For |
|---|---|
| This week | the groups above, with **I wrote to them**, **I thanked them**, **Not now** and **Get a draft** |
| Keep in touch | everyone you are close to, when they are next due, and their pace |
| Your news | who helped, who gave you a hand this year and who is close, and who has heard |
| Their news | what is coming up, what is new, and what you have mentioned |
| Writing rules | how you want messages written |

Today shows the first three people. Insights counts how many you are in touch with as planned, how many introductions became a chat, and
promises kept, each with the people behind the number.

## After a conversation

**Log a conversation** saves all of it in one step: what you talked about, advice, a detail to remember, promises on both sides, who they pointed you
to, your news they heard, and the next step. One undo takes all of it back. A chat that was planned is completed, not added twice.

When someone changes jobs, the old one moves into their history, the old work address is marked as old, and the move is a reason to write.

A note that was saved on its own, such as a row typed in the Sheet, belongs to the chat with that person on that day. An older note is never
shown as if it came from the last talk.

## Drafts

**Get a draft** copies a text for any chat: who they are, why now, what you could say, the last talk, their advice, the subjects of your
earlier messages, and your writing rules. It asks for one draft and says not to send it. A connected assistant gets the same facts from
`crm_outreach` by itself.

Writing rules are records. A website change is available to an authorized assistant on its next lookup.

## What it does not know

- Whether a message was sent, unless you or an assistant logs it, or your sent email is read by the email script.
- Whether someone heard your news from somebody else.
- Whether now is a good time for *them*. It knows only the dates and limits you gave it.
