# Install and run

[Overview](../README.md) · [User guide](guide.md) · [Screenshots](gallery.md) · [Operations](operations.md)

Choose the offline file to explore the interface, or run the Worker locally to try authentication, restores and real D1 writes. Neither requires a cloud account.

## Local installation

Extract the release ZIP into a new directory and open a terminal inside `jonahos-capital`. Use Node.js 24 and npm. The package declares Node 22 or later. The tested environment was Linux with Node 24. On Windows, use WSL for the browser and shell instructions.

```bash
node --version
npm ci
npm run build
npm run demo:build
npm run demo
```

**Expected result** — the build prints the schema summary, six bundle fingerprints and preview size. The demo prints `Fictional demo · 49 contacts`, its address and a temporary key. It starts a local Cloudflare runtime with its own disposable D1 database. Leave the terminal running.

1. Open [https://localhost:8799](https://localhost:8799). The development certificate is self-signed. Only use the exception on this localhost address for the process you started.
2. Paste the temporary key into **Owner key** and choose **Sign in**. Today shows a pending decision and interviews. The page footer identifies the sample.
3. Go to **Contacts**, search for Elia Fern and open the profile. Try a note and undo it in **History**. All local changes disappear when the process ends.
4. Press Ctrl+C to stop. Restart with `npm run demo` for a clean sample and a new key. Closing the tab alone leaves the server running.

![Owner sign-in without credentials](images/sign-in.png)

### Three ways to explore

| Path after building | Storage and limits |
|---|---|
| `demo/dist/JonahOS-Capital-Demo.html` | Open directly in a modern browser. The cross-industry sample lives in the page. Reload to discard record changes. Theme preferences may persist. |
| `npm run demo` | Sign-in, backup, restore, edit conflicts and history against local D1. No Google or external assistant credentials required. |
| `crm/dist/preview.html` or **Load made-up records** on a fresh Worker | The smaller, finance-focused 34-contact fixture used in the historical tests. |

`demo/dist/sample.json` is a generated backup of the 49-contact sample. In an isolated test Worker choose **Theme and settings → Restore a backup** and select it. This replaces the existing fictional data. **Start over with fresh made-up records** loads the original 34 contacts. Restart the demo to get all 49 back.

## Start with an empty local database

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Use this temporary value only in a disposable development session. In a Bash shell, keep it out of shell history by reading it at the prompt.

```bash
read -rs -p "Temporary key " DEMO_KEY
CLOUDFLARE_CF_FETCH_ENABLED=false RELEASE=1 node tests/serve.mjs 8799 "$DEMO_KEY"
unset DEMO_KEY
```

The test server accepts the key as a process argument. Use it only on a trusted machine. The first signed-in visit initializes schema 5. Choose **Add a record** to experiment on the empty copy. Check that after the first manual entry, settings no longer offer a sample reset. Entries in an explicitly loaded demo remain disposable. Keep this environment synthetic.

## Optional Cloudflare deployment

These are operator instructions. The release package has no deployment workflow. Review [security](../SECURITY.md) and [known issues](findings.md) before deploying. Use a **new** account or isolated namespace, fresh resource names and a dedicated database. Do not target any existing Worker. This candidate is for evaluation.

1. Build locally, authenticate to the intended account and confirm its identity.

```bash
npm ci
npm run build
npx wrangler login
npx wrangler whoami
npx wrangler d1 create my-capital-evaluation-db
cp crm/wrangler.jsonc crm/wrangler.local.jsonc
```

2. Edit the ignored `crm/wrangler.local.jsonc`. Use a unique Worker name such as `my-capital-evaluation` in `name` and `vars.NAME`. Set `database_name` to the database just created and replace `YOUR-DATABASE-ID` with the returned value. Keep binding `DB`, module rules, entry point and compatibility settings intact.
3. After deciding to publish that separate evaluation instance, use the local configuration explicitly.

```bash
npx wrangler deploy --config crm/wrangler.local.jsonc
```

4. Open the HTTPS address it prints. The closed setup page should say **One step left**. Use **Make a key** there and save the generated 64 lowercase hex characters in a password manager. Enter it at the hidden prompt below. The dashboard alternative is **Workers & Pages → your Worker → Settings → Variables and Secrets → Add → Secret**. Use the name `OWNER_KEY`.

```bash
npx wrangler secret put OWNER_KEY --config crm/wrangler.local.jsonc
```

5. Reload and sign in. The initial authenticated page request prepares D1. Do not manually run the generated start SQL on top of an existing database. Confirm the schema and record mode using only your evaluation database.

```bash
npx wrangler d1 execute my-capital-evaluation-db --remote --config crm/wrangler.local.jsonc --command "SELECT name,value FROM settings WHERE name IN ('schema','records');"
```

An empty installation reports `5` and `made-up`. A real-data backup can only be restored into a separate empty installation. See [data modes and recovery](operations.md). Your first successful manual entry in a fresh database changes the mode to protected. Avoid entering real material in a loaded sample. The public copy provides no switch for converting a populated sample into a protected database.

## Optional development tools

```bash
npm --prefix jonahos-test ci
npm run build:copy
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run verify -- --browser
```

The connector build uses local esbuild. It has no deployment step. See [test results](TESTS.md) before interpreting the status.

Cloudflare references — [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [D1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/).
