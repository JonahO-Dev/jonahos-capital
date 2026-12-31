# Product gallery

All images below come from the browser running the packaged Worker against a disposable database. People, organizations, events, email subjects and assistant activity are fictional. The application rendered the records. No mailbox, chat provider or live CRM was connected.

## Your day

![Today with application counts, work to review and next interview](images/today.png)

The first priority and interview share the screen. A new item links to the underlying save.

![Today in the dark theme](images/dark.png)

The same sample follows the browser’s dark color scheme.

## Applications

![The board groups openings by application stage](images/pipeline.png)

One person can track several roles at the same organization. Each card belongs to a distinct role.

![Tests with pending steps and reusable results](images/assessments.png)

Choose **Pipeline → Tests** to see deadlines and results.

![Organization limits and usage](images/limits.png)

**Pipeline → Limits** shows capacity for each tracked cycle.

## People and relationships

![Contact directory showing relationships, locations and next steps](images/contacts.png)

**Contacts → Everyone** includes people without a job search.

![Maren Ashgrove’s contact profile with call preparation and prior conversations](images/profile.png)

Select Maren Ashgrove for details, context and the last conversation.

![Elia Fern’s personal relationship record with two walks and an upcoming promise](images/friend.png)

Find Elia Fern. A friend can have a complete history without an organization or application.

![Contact revision history and changed fields](images/versions.png)

Choose **See history** on Maren’s profile to inspect earlier versions.

![Weekly relationship priorities and follow-up actions](images/relationships.png)

Open **Relationships → This week** for thank-yous, promises and replies.

![Personal news and upcoming events for contacts](images/moments.png)

**Their news** collects personal dates and changes worth remembering.

![An update and the people who have heard about it](images/news.png)

**Your news** helps close the loop with people who helped.

## The network

![Organization directory with contacts, offices and application counts](images/organizations.png)

**Network → Organizations** shows coverage by group and office.

![Introductions grouped by status](images/introductions.png)

**Introductions** distinguishes a name to mention from a connection already made.

![Relationship map with groups and recorded links](images/map.png)

Choose **Map** to explore recorded links. Possible links have their own filter.

## Interviews and practice

![Preparation overview with a study plan and upcoming interviews](images/prep.png)

**Prep** shows work due and weak topics.

![Interview brief with stages and preparation priorities](images/interviews.png)

**Interviews** separates a confirmed next round from what might happen later.

![Practice list and options for working through questions](images/practice.png)

**Practice** offers an in-app session or a handoff.

![Generated text for a practice session in an assistant chat](images/assistant.png)

Choose **Practice in a chat** to inspect the prompt before sharing. No provider session is depicted.

## Evidence, review and recovery

![Insights with outreach conversion and application results](images/insights.png)

Open the numbers in **Insights** to review the people behind them.

![Automatic saves from fictional email receipts and assistant sessions](images/mail.png)

Choose **Today → New since you last looked → Show all**. This shows saved outcomes from synthetic messages.

![Open questions about ambiguous applications and messages](images/questions.png)

**Questions** holds decisions that need a person’s input.

![Change log with an Undo action for eligible changes](images/history.png)

Open **History** to see who saved what and when.

![Sign-in form with an empty key field](images/sign-in.png)

The site requests the owner key before showing records.

![Theme, backup and optional integration controls](images/settings.png)

**Theme and settings** holds display preferences and separate integration controls.

## On a phone

| Today | Relationships | Pipeline |
|---|---|---|
| ![Today on a 390-pixel phone](images/phone-today.png) | ![Follow-ups on a 390-pixel phone](images/phone-relationships.png) | ![Application board on a 390-pixel phone](images/phone-pipeline.png) |
| ![Today in dark mode on a 430-pixel phone](images/phone-dark.png) | ![Relationship queue in dark mode](images/phone-follow-up.png) | ![Application stages in dark mode](images/phone-applications.png) |

## Reproduce the gallery

After [installing the browser dependencies](install.md), stop any other demo on 8799 and run the following from the project root.

```bash
npm ci
npm run build
npm run screenshots
```

The script starts its own pre-seeded Worker, generates a temporary secret, opens Chromium and writes 31 PNGs to `docs/images/`. It checks for document overflow, browser errors and unmasked keys, then shuts down the local Worker. It never attaches to an existing site. The desktop viewport is 1440 × 960 at 1.5× density. Mobile viewports are 390 × 844 and 430 × 932 at 2× density. Dates, font rendering and relative times can change. Review every image before publication.
