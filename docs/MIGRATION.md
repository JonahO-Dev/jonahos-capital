# Map a tracker without losing its meaning

Start with a read-only copy of a fictional tracker. Keep the original outside the repository. Capital accepts its own JSON backup format. It has no one-click CSV, arbitrary workbook or mailbox import.

| Source | Destination | Preserve |
|---|---|---|
| People directory | Contact and contact details | One identity per person, past jobs and aliases separately |
| Employers | Organization | Parent, groups, offices and shared limits |
| Openings | Role and role date | Cycle, location, requisition and eligibility |
| Submissions | Application and stage | Submission evidence and the actual day |
| Emails | Attempt, reply or question | Origin, thread and which attempt received the reply |
| Meetings | Conversation, attendees and notes | Purpose, introduction, attendance and what was actually said |
| Interview log | Stage and debrief | Invited, scheduled and completed states separately |
| Promises | Promise or task | Who owes what, deadline and completion |

1. Pick a small fictional set. Use **Add a record** for organizations, contacts and roles first. Use **Application step** only for an actual submitted or subsequent event. For a supported Sheet tab, use the documented editable columns. Never invent an ID.
2. Resolve namesakes by organization and address. A contact can move employers. Keep a missing office unknown. Do not merge two identical titles across requisitions.
3. Record each completed meeting once. Put practice into Prep. A scheduled round alone should not raise completed-interview counts.
4. Compare unique people, submitted roles, replies, completed interviews and open promises with the original sample. Inspect ambiguous items in Questions.
5. Export, restore to a fresh evaluation database and compare again. Preserve any unresolved differences. Consult [the generated schema](SCHEMA.md) for the exact fields.
