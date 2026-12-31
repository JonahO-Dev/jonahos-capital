# Automatic tracking from email

Every half hour a script in the owner's Google account looks at the emails that are already saved in their Drive. It sends the CRM the
few lines that say what happened to an application, and the CRM decides what that means. The script is `mail/Code.gs`, and the steps to
set it up are in `mail/README.md`.

## What happens with an email

| It says | What the CRM does |
|---|---|
| Your application arrived | Adds the role and the application, or confirms the one that was already there. This is the only news that starts an application by itself |
| You are invited to an interview | Adds the round as **invited**, or as **scheduled** when the email gives a day. It is never marked as done by an email |
| An interview was moved or called off | Asks, with the new day one tap away |
| Your application closed because you did not answer | Asks whether that is right |
| Take this test by a date | Adds the test with its deadline and links it to the application. A test whose result counts for a whole firm is linked to every open application there. If no application for it is saved, the test is kept and the application is asked about |
| Your test is complete | Marks the test as done |
| We will not be moving forward | Ends that application |
| You have a place on a program | Adds **Selected** |
| We are pleased to offer you | Adds **Offer received**. Accepting and declining stay on the website, behind a second confirmation |
| You wrote to someone you know there, or they answered | Adds the message or the answer, with its date and subject |
| You wrote to someone new | Asks whether to add them |
| Your message came back | Marks that address as no longer working |

Everything saved this way says **Email** as its source, shows on Today under **New since you last looked**, and can be undone there.
An email that was taken back is not saved again.

## How it decides

Reading and deciding are two steps (`crm/shared/mail.js` finds what an email seems to say, `crm/shared/evidence.js` weighs it).

1. **Is it about recruiting, and about the owner?** Mailings, news about other applicants, and quotations are set aside.
2. **What happened?** A receipt, a test, an interview, a decision, an offer.
3. **Does it stand?** A correction, "not yet", a waitlist, an application that is "still under review", an earlier decision told again, or
   a forwarded email means that a decision is not saved.
4. **Is an offer an offer of a job?** An offer of help, time, a seat, a scholarship or an invitation is none.
5. **What is it about?** Every job number, office, year, group and level is taken from the subject and from the sentence with the news.
6. **Does it agree?** With itself, and with the application it would change. One contradiction is enough to ask. So is anything that
   only another open application has.
7. **Then:** save, ask, keep for later, or do nothing.

Closing an application by mistake costs more than one question too many, so every doubt ends in a question. A rejection, an offer, an
interview or a place for an application that is not saved is always asked about first.

## When it is not sure

It saves only when the email can be about one application and no other. Otherwise it asks, with the likely answers to choose from.

| The email | What happens |
|---|---|
| Names no role, and more than one application there is open | One question that lists them |
| Is anything but a receipt, for an application that is not saved | "Add it?" |
| Contradicts itself, or the application it would change | "Is this a rejection?", with the reason and every answer that could be right |
| Takes back an earlier rejection | The same question, with "Take back the rejection" as an answer |
| Says something the rules do not recognize | It waits under **Emails to read**, on the website and for ChatGPT and Claude, who can read it and log what it says |
| Arrived without its text | Its subject is used. If the text comes later, it is read again and the question closes by itself |
| Is news about an application that already ended | Nothing changes |
| Is a mailing, a newsletter, an event or a job alert | Nothing changes |

Orders inside an email are words like any others. Nothing in an email can make the CRM do something other than the lines above.

## What leaves Google, and what does not

- **News about an application:** the subject, the address's domain, and up to 12 lines that mention an application, a role, a test, an
  interview or a decision. At most one of them is kept, as the note on that step or beside a question.
- **A message to or from someone in the CRM:** who, when, which way, and the subject. Not its text.
- **A first message to someone new:** the subject and the first name.

The script filters sensitive patterns and skips certain messages. This is best-effort filtering. Subjects, excerpts and identifying details can still leave Google. Review the permissions and use only authorized source material.

The script asks Google for three permissions: read Drive files, contact the CRM's address, and run on a timer. It has none to change a
file, and none to read, send or delete email in a mailbox.

The email key opens one door. It can add news as described above, and it can read the names, email addresses, firms and recent
subjects of the people in the CRM, which the script needs to tell who a message was with. It cannot open the website, record a
decision on an offer, or change a setting.

## Validation

Run `npm run test:mail` on a built copy. The suite exercises synthetic messages and a substitute for Google. The categories are deterministic rules. Treat every automatic interpretation as reviewable and check ambiguous cases in Questions. No mailbox accuracy estimate is implied.

## Limits

- It is as current as the emails in Drive. The website says when it last looked, and when the text of emails stops arriving.
- It looks back ten days, or as many as its settings say. Anything older stays as it is.
- One run takes up to four minutes. What is left waits for the next run.
- An interview is called done by the owner, by an assistant they instruct, or by answering the question that the CRM asks the day after.
