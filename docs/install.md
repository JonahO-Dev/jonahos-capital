# Install JonahOS Capital

**First win** · Open a fictional contact, record a conversation and undo it. For the website, follow steps 1–5. Google Sheets, Dot, email scanning and assistant access are separate options.

## 1. Get the files

1. [Download the repository ZIP](https://github.com/JonahO-Dev/jonahos-capital/archive/refs/heads/main.zip) for the current setup guide and examples. If you already extracted the setup kit, open `jonahos-capital`. Set up the offline demo, private Worker and optional integrations independently. The [tested application snapshot](https://github.com/JonahO-Dev/jonahos-capital/archive/fb3eba1bb811c1b386537aad3687c6db90825106.zip) contains the same application code with earlier documentation.
2. Windows → right-click → **Extract All**. Mac → double-click. Keep the code in a private folder. Open it until you see `package.json`, `crm`, `sheet` and `mail` side by side.
3. **Just browsing?** The setup kit includes a separate `Previews/JonahOS-Capital-Demo.html`. Open it in your browser. Choose **Contacts → All**, search for Elia Fern and try editing the sample. Reload to discard record changes. To build that page from source, use step 2.

**Check** · Keep the repository on your computer. Only two files per optional Google integration need to be copied later. No ZIP goes to Cloudflare or Apps Script.

## 2. Start a local copy

1. Install [Node.js 24](https://nodejs.org/en/download) with npm, then reopen the extracted folder. In Windows File Explorer type `cmd` in the address bar and press Enter. On Mac open Terminal, type `cd` followed by a space, drag the folder into the terminal and press Return.
2. Run each line separately. Start in the folder with `package.json`, one level above `crm`. Wait for each command to finish.

```sh
node --version
npm ci
npm run build
npm run demo:build
```

3. Node should report version 24. The build creates `crm/dist` and the demo creates `demo/dist/JonahOS-Capital-Demo.html`. For a temporary database, run the next command.

```sh
npm run demo
```

4. Leave this window open. Look for **49 contacts** and a temporary key. Open [the local demo](https://localhost:8799). The local certificate is self-signed. Limit any exception to this exact localhost address while your demo runs.
5. Enter the temporary key under **Owner key → Sign in**. In **Contacts**, search for Elia Fern. Add a fictional note, then open **History** and undo it.

**Check** · The note disappears. Stop with Ctrl+C to discard the database. The hosted site starts separately. Skip steps 3–8 if this was all you wanted.

## 3. Create a private Cloudflare database

1. Sign up at [Cloudflare](https://dash.cloudflare.com/), verify your email, enable two-factor authentication and select the intended account. If you also use Memory, use the same account for the optional connection. Keep the databases separate.
2. Open **Workers & Pages**. Choose a `workers.dev` subdomain if prompted now or during deployment. Review [plan limits](https://developers.cloudflare.com/workers/platform/pricing/). No domain purchase or template Worker is necessary.
3. From the Capital folder, log in and verify the browser account name and ID.

```sh
npx wrangler login
npx wrangler whoami
```

4. Check **Workers & Pages** and **D1** for name collisions. Use a new Worker name such as `jos-capital-lab` and a new database name such as `jos-capital-db`. This next command creates remote storage. Decline automatic edits to the example file.

```sh
npx wrangler d1 create jos-capital-db
```

**Check** · Save the database name and the returned UUID privately. Use the new D1 ID, never the account ID or Memory’s D1 ID.

## 4. Tell the Worker which database to use

1. In the extracted `crm` folder, duplicate `wrangler.jsonc`. Rename just the copy `wrangler.local.jsonc`. Show file extensions so the name does not end in `.txt`. Open the copy in a plain-text editor.
2. Change these four values only. Keep double quotes and punctuation. Use your own names if they differ.

| Where in the private file | Value to enter |
| --- | --- |
| First `name` | `jos-capital-lab` |
| `vars` → `NAME` | Same Worker name, `jos-capital-lab` |
| `d1_databases` → `database_name` | `jos-capital-db` |
| `d1_databases` → `database_id` | UUID from step 3 |

3. Keep `binding` as `DB`. Keep the private copy out of Git. Back at the terminal in the Capital root, check the build without deploying.

```sh
npx wrangler deploy --dry-run --config crm/wrangler.local.jsonc
```

**Check** · Check the printed database binding. If the Worker file is missing, run `npm run build` from the root and try again. If you see Memory’s database or a real installation, stop.

## 5. Start the hosted website

1. This creates or updates a Worker. Review the account and name before continuing. Use this exact command with your private configuration.

```sh
npx wrangler deploy --config crm/wrangler.local.jsonc
```

2. Open the exact HTTPS address printed at the end. Look for **One step left**. Choose **Make a key**, save the 64-character key in a password manager and return to the terminal.
3. Run this command and paste the key only at the hidden prompt.

```sh
npx wrangler secret put OWNER_KEY --config crm/wrangler.local.jsonc
```

4. Refresh the HTTPS site, confirm the hostname and sign in using your new key. The first authenticated page initializes schema 5. Save the site origin privately without a trailing slash. In **Workers & Pages → your Worker → Bindings**, verify `DB` points to Capital.
5. In this disposable installation add a fictional contact using **Add a record**. Refresh and open their profile.

**Check** · The record survives. For personal use start with a separate empty database. An explicitly loaded sample remains disposable. Never load the sample while another person or tab saves the first record. [Data modes and recovery](operations.md)

## 6. Optional Google Sheets sync

1. In a new [blank Sheet](https://sheets.new), name the file **Capital Test**. Set **Share → General access → Restricted**. Use a different workbook from Dot. Select **Extensions → Apps Script**.
2. Replace the default `Code.gs` with all of [sheet/Code.gs](../sheet/Code.gs). Change only `SITE` to the HTTPS origin from step 5, inside the existing quotes. Use no trailing slash.
3. Select **Project Settings → Show appsscript.json manifest file in editor**. Return to **Editor → appsscript.json**. Replace its content with [sheet/appsscript.json](../sheet/appsscript.json). Save. This manifest enables Drive v3 and controls access. No web app deployment is needed.
4. Reload the Sheet. Look for **CRM** beside Help. On the Capital website choose **Theme and settings → Connect the Sheet**. Copy the one-time Sheet key.
5. In the Sheet choose **CRM → Connect**. Check the account and permissions. After authorization repeat **CRM → Connect** if necessary. Paste the Sheet key into the prompt, never a cell. This starts scheduled sync every 15 minutes.
6. Check **People**, **Applications**, **Questions** and **Sync**. Change a fictional **Next step** in a white cell. Choose **CRM → Sync now**. Verify the change online. Undo in **History** and sync again.

**Check** · In Apps Script run `backup` once and verify a ZIP inside the private **High Finance CRM backups** folder. Leave the backup intact. Stop synchronization with **CRM → Stop syncing**. [Detailed Sheet help](../sheet/README.md)

## 7. Optional email updates from Dot

1. First complete Dot’s Outlook snapshot and approved text export. You need its `Email Index` tab and `Mail Text` folder. The Capital mail reader does not open your mailbox. It can send selected evidence to Capital and change CRM records. Use fictional data first.
2. Open [Apps Script](https://script.google.com/) → **New project**. Name it **Capital Mail Test**. This is a standalone project. Keep it separate from the Capital Sheet project and all Dot scripts.
3. Replace `Code.gs` with [mail/Code.gs](../mail/Code.gs). As in step 6, show the manifest and replace it with [mail/appsscript.json](../mail/appsscript.json). This one enables Sheets v4 and broad Drive read access. Confirm those permissions are acceptable.
4. In `SETTINGS` replace `site` with Capital’s HTTPS origin, `me` with your matching names, `school` with school domains and `skip` with excluded domains. Replace `workbook` with the Dot spreadsheet ID and `folder` with the **Mail Text** folder ID. Retain `Email Index` and `America/New_York`. Remove every `YOUR-` placeholder.
5. In Capital choose **Theme and settings → Email → Connect email**. Save the new email key in **Project Settings → Script Properties → Add script property** with the lowercase property name `key`. Save. The owner and Sheet keys do not belong here.
6. Select `checkNow` in the editor, click **Run**, verify permissions and inspect **Executions**. Use a recent fictional message with an English timestamp and a matching text file. Check the resulting evidence or review question in Capital.
7. Once the single test succeeds, `connect` runs another check immediately and installs a 30-minute trigger. Use `pause` to stop that timer.

**Check** · A replay should not create a duplicate. If nothing is read, verify the folder ID, `Mail key` and a displayed time like `Dec 30, 2026 3:00 PM`. [Mail format](../mail/README.md)

## 8. Optional assistant access

1. Install [JonahOS Memory](https://github.com/JonahO-Dev/jonahos-shared-ai-memory) in the same Cloudflare account. Follow **Optional Capital connection** in its setup guide to add the `CRM` service binding to Memory.
2. Reauthorize the assistant with read-only CRM access. Ask it to use `crm_today` on your fictional instance. Check for five CRM tools before considering any additional permissions.

**Check** · The connector in `jonahos-test` is for development. Keep it off your live account. [More integrations](integrations.md) · [Empty database and recovery details](installation-reference.md) · [Access limits](ASSISTANTS.md)

[Google manifest instructions](https://developers.google.com/apps-script/concepts/manifests) · [Cloudflare Workers setup](https://developers.cloudflare.com/workers/get-started/guide/)
