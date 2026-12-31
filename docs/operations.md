# Data, backups and upgrades

## Know which copy is open

A new Worker starts empty with the option to load fictional records. Your first successful ordinary save on an empty installation sets `records` to `real` in the same transaction. The website removes the sample reset and replacement controls. A rejected save and starter interview questions do not change modes. Undoing the first entry does not undo protection.

The local demo and any explicitly restored sample remain in `made-up` mode after edits. A confirmed reset replaces the contents. Keep personal data out of a demo. Use an entirely separate empty database for personal use. There is no conversion control for an existing sample.

For an upgrade from RC1, export first. On the next signed-in visit, a database with manual entries and no completed restore marker becomes protected. If you were entering data in a restored sample, it still behaves like a sample. Verify the mode in settings before continuing.

A restore of a genuine, compatible non-demo backup into an empty installation switches the database to real mode. The site blocks replacing a populated real-mode database.

## Export and recover

1. Choose **Theme and settings → Download a backup**. Store the JSON securely. It contains history as well as current data. Treat the contents as confidential. A visible name beginning with `high-finance` is an inherited file convention.
2. Stop edits and scheduled integrations before a final export. Keep two copies in separate access-controlled locations. Record the application version and check that the backup has `app`, `format`, `tables`, `changes` and `revisions`. An export is not a tested restore.
3. For a rehearsal use `npm run demo`, download a sample backup, add a fictional task, then choose **Restore a backup** and select the saved JSON. The added task should disappear. Recheck Elia Fern’s two walks, the two Penhallow offices, Prep and the change history.
4. For an actual recovery, create a separate empty instance and sign in before restoring. Do not load samples there. Upload the JSON through settings. If starting with a ZIP from Drive, extract the JSON first. Wait for completion before editing. An interrupted import may require restarting the same restore. Retain the source backup until the replacement has been verified.
5. Compare counts and several individual histories, reconfigure keys and scheduled integrations separately, then switch over only after getting the owner's approval. Never point a test connector at a real database.

![Settings showing theme, backup and integration controls without keys](images/settings.png)

The optional Sheet backup is a secondary copy. Run the Apps Script `backup` function manually, check the new ZIP in Drive, extract and rehearse with fictional data. A successful Sheet sync alone does not prove that the Drive upload succeeded.

## Import an existing tracker

Use the [mapping checklist](MIGRATION.md). There is no general CSV upload button. For small sets, enter records through the supported forms or edit supported Sheet columns after a clean sync. Preserve the permanent IDs. Changing rows, introductory context or dates can affect results. Copying an entire unknown workbook into a connected Sheet is unsafe.

## Upgrade

1. Read the [changelog](../CHANGELOG.md). Record the current Worker deployment, configuration, schema version and dependency lockfiles. Back up using the steps above and rehearse restoring into another database.
2. In a new checkout run `npm ci`, `npm run build`, `npm --prefix jonahos-test ci`, `npm run build:copy`, then `npm run verify -- --browser` with [Playwright installed](install.md). Resolve failures before proceeding.
3. Try the candidate on a dedicated evaluation instance. The first signed-in page load applies schema changes. Compare row counts, inspect a conversation, a completed round and a planned interview, and check History. Verify Sheets and email independently with isolated synthetic fixtures.
4. Only after approval, follow the deployment instructions for your own Worker. Keep the previous compatible deployment available. Rolling back code does not reverse writes or migrations. If necessary, recover the backup into a fresh instance. Older builds will not display newer record types.
5. For an existing Sheet choose **CRM → Sync now** and confirm every pending edit arrived before **Rebuild every tab**. Rebuilding first may leave unsynced edits in hidden copies.

## Troubleshooting

| Symptom | Check |
|---|---|
| The localhost page will not load | Use HTTPS on port 8799. Stop any earlier demo and wait for the new key. Check Node 24 and run the build again. |
| Sign-in repeats | Use this process’s key. Secure cookies require HTTPS. Deleting site cookies and signing in again may help. |
| Setup shows a locked page | Verify Worker secret name, format and target account. Never paste the key into an issue. |
| Database has no tables | Open the authenticated home page first. Check binding `DB` and the name in your local config. |
| A save reports a conflict | Read the newer version and reconcile your fields. Retry once using the current version. |
| A message has no effect | Check **Questions**, the email index, text files and last sync. Confirm that the role, office and requisition match. |
| No assistant tools | Check which connector is installed, its CRM grant, and the service binding. The standalone public memory package cannot expose Capital tools by itself. |
| Browser tests hang | Stop local demos on ports 8799–8801. Install Chromium and its system dependencies. Confirm localhost resolves and bypasses proxies. |
| A script reports 403 | Verify its dedicated key, configured site, account grants and enabled Google services. Check the execution log privately. |
| Partial restore | Stop other writers. Keep the original JSON. Restart in an empty copy and verify history and revision counts before trusting it. |
