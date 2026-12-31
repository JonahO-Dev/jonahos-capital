# The two-way Google Sheet

Every 15 minutes a small script in the Sheet sends what changed there and writes back what changed in the CRM. Both sides can be
edited at any time. The script is `sheet/Code.gs`, and the steps to set it up are in `sheet/README.md`.

## How an edit finds its record

Column A holds each record's permanent ID. Rows can be sorted, filtered, moved and inserted, and extra columns can be added.
A hidden tab called `_synced` remembers what every row looked like after the last sync. For each cell that differs, three texts
are compared: what it showed then, what it says now, and what the CRM says now.

| What happened | Result |
|---|---|
| Changed only in the Sheet | Saved in the CRM, as an ordinary change with its own line in History and an Undo button |
| Changed only in the CRM | Written into the Sheet |
| Different cells changed on both sides | Both are kept |
| The same cell changed on both sides | The CRM keeps its value, nothing is lost, and one question asks which is right |
| The same text typed on both sides | Nothing to do |
| Typed while a sync was running | Left alone, and sent with the next one |
| A word that does not fit | Stays where it was typed, marked with the reason, until it is fixed |
| A new row | Gets an ID. If the answer is lost on the way, the next sync finds the saved record instead of adding a second |
| A copied row | Pointed out. Clear its ID to add it as a new record |
| A deleted row | Archived if nothing depends on it. A record with history comes back |
| More than 10 deleted or 60 changed rows at once | Held back until **CRM, Send a large change** is chosen |
| The CRM cannot be reached | Nothing is marked as synced, and the next run starts from the same place |
| The CRM was restored from a backup | Syncing stops until **CRM, Rebuild every tab** is chosen. The old tabs are kept |

**New in 0.6.0.** People has **What they are to you**, **How often**, **Not before** and a grey **Next contact**. Applications has **Step time**, Chats
has **Time**, and Tasks has **Time due**, **Person** and **Role**. There are five more tabs: Tests, Promises, Introductions, Their news and Writing
rules. A Sheet that was set up earlier keeps its layout and goes on working. To get the new columns and tabs, choose **CRM**, **Sync
now**, and then **CRM**, **Rebuild every tab**, once. The old tabs stay as hidden copies, and the script itself does not change. Syncing first
matters: an edit that was not sent yet stays in the hidden copy and does not reach the CRM.

A time needs its date beside it, and can name a zone, such as `11:17 AM ET`. A chat that is saved already is pointed out with its row, instead
of being added a second time.

Grey columns are worked out by the CRM and return to its value. A status is one of them. To move an application, fill in **Add a
step** and **Step date**. The step is saved and the two cells empty themselves. An offer can only be recorded and decided elsewhere.

Text from an email or a website is always written as text, so it can never run as a formula.

## Backup and sync checks

A completed sync only confirms the data exchange. Check for a new ZIP in Drive after a change and rehearse restoring it into a separate instance. The existing script retains the legacy folder name **High Finance CRM backups**. See [Google setup](../sheet/README.md) and [recovery](operations.md). Always sync before rebuilding tabs.
