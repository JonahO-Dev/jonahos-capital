# Optional integrations

The core app runs without Google, a mailbox or an assistant. Every integration below is opt-in. Keep evaluation credentials and sample data separate from operational systems.

![Settings for backups and separate Google connections](images/settings.png)

## Google Sheets

Use a **new blank spreadsheet**. Go to **Extensions → Apps Script** and follow [the exact installation steps](../sheet/README.md). Copy `sheet/Code.gs` and `sheet/appsscript.json` into the bound script, replacing only `SITE` in that private copy. Reload the workbook and run **CRM → Connect**. Use the one-time Sheet key shown under **Theme and settings → Connect the Sheet**. Keep it out of cells and chat.

- Check the first sync for **People**, **Applications**, **Firms**, **Questions** and **Sync**. The inherited tab names, IDs and field mappings remain stable.
- Change a fictional contact's next step in a white cell. Choose **CRM → Sync now**, then look up the same person on the website. Undo there and sync again. A conflict should stay visible for review.
- Scheduled sync runs every 15 minutes. Always sync before rebuilding tabs. Verify the Drive backup manually. The [sync reference](SHEET.md) explains row matching and conflict handling.

```bash
npm run test:sheet
```

This runs the actual script with a simulated Google host and the local CRM. It never opens a real workbook.

## Email tracking

The script reads an existing email index and text folder in Google Drive. You supply the export process. There is no bundled Gmail or Outlook mailbox connection. The script has broad Drive read access. See [the file format and setup steps](../mail/README.md) and [classification rules](EMAIL.md).

1. In a separate Apps Script project copy `mail/Code.gs` and its manifest. Fill in the private copy of `SETTINGS` with your HTTPS site, identifying names, skip list, school domains, workbook and folder IDs. Confirm the tab and time zone.
2. Use **Theme and settings → Connect email**. Put the one-time email key in **Project Settings → Script Properties** as `key`. Test once with `checkNow`. Only then run `connect` to check again and start the timer.
3. With fictional inputs, verify a receipt appears under **New since you last looked**. Check **Questions → Emails to read** for an unclear message. Inspect **Theme and settings → See what it did** after a run.
4. Run `pause` and disconnect the integration on the website to stop it. Confirm the scheduled trigger is gone.

A fixture can use subject “Application received for Research Assistant GI-18” from `careers.example.org`. Use a recent date in the index and matching daily file. The text block uses the same key as the index.

```text
##### MAIL sample-001 #####
Text:
We received your application for Research Assistant GI-18 at Groveglass Institute.
##### END sample-001 #####
```

```bash
npm run test:mail
```

The script can transmit subjects, selected excerpts and identifying context. Check institutional rules and the destination before enabling. Review automatic saves, especially corrections, repeated job titles, office changes and offers.

![The Today feed attributes sample changes to email and assistants](images/mail.png)

## Assistants

**Without a connector**, go to **Prep → Practice → Practice in a chat**. Review and copy the generated text into your chosen assistant. Only the text you share goes into that conversation. Return to the app to record outcomes. Relationship drafting also produces text for review. No model key is needed to use the local app.

![A generated practice handoff ready for review](images/assistant.png)

**With the reference connector**, the app has a private service interface. The `jonahos-test` folder contains an OAuth test Worker and MCP tools for synthetic use. Its own test marker is intentional. The public [JonahOS Memory](https://github.com/JonahO-Dev/jonahos-shared-ai-memory) package is a separate project and does not install the CRM bridge.

```bash
npm ci
npm --prefix jonahos-test ci
npm run build
npm run build:copy
npm run test:assistants
```

The final command emulates client registration, authorization and CRM calls inside a local runtime. Expect ten CRM integration checks. The connector also compares its announced version with its manifest. See [findings](findings.md).

| Consent on the connector | CRM actions |
|---|---|
| No access | No CRM tools |
| Can read | Nine lookups including Today, contact summaries, outreach, questions and briefs |
| Can read and save | The nine lookups plus answer, log, conversation and relationship changes |
| Can read and save, and run interview practice | All 18, including five additional preparation tools |

For an independently reviewed, CRM-capable connector, verify that its `CRM` service binding targets the dedicated evaluation Worker with entry point `CrmService`. It requires a **different** D1 database for memory, an `OAUTH_KV` namespace and its own `OWNER_KEY`. Do not share the CRM owner key with the connector or an assistant.

In a client supporting remote MCP, add the reviewed connector's HTTPS `/mcp` endpoint, confirm the displayed callback host and select only the required projects and CRM grant at sign-in. Memory writing is a separate choice. Refresh the tool list. Test with “Did I apply to Penhallow Investment Banking in Chicago?” and “What about requisition PC-999?” Expect yes and no in the demo. Confirm read-only consent exposes no write tools. With save permission, an ambiguous rejection should create one question and leave both applications unchanged.

Do not expose the bundled test connector publicly. A production bridge, automatic chat reminders, scheduled Dot tasks, a live provider account and an inbox exporter are outside the distribution. Client compatibility and consent screens may vary. [All tool contracts](ASSISTANTS.md) · [Security review](../SECURITY.md).
