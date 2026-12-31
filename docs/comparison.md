# Public edition comparison

**Baseline** — the recovered application 0.6.0 archive, schema 5. **Candidate** — JonahOS Capital 0.6.0-rc.3. The comparison uses an offline archive and fictional records. It does not inspect a running deployment or prove the state of a private database.

## Method

1. Verify the source archive fingerprint against the handoff. Rebuild upstream locally and compare all six Worker files byte for byte. All six matched. Cross-check each retained bundle against the recovered [version inventory](versions.md). All 54 files across nine available source archives matched.
2. Compare relative paths and SHA-256 digests for every upstream file and each file in the sanitized distribution. Review changes to source, configuration, build tools and fixtures separately from generated files. The full digest inventory is provided separately to the maintainer.
3. For the original branding pass (RC1), parse JavaScript in `crm/web`, `crm/src`, `crm/shared` and `jonahos-test/src`. Normalize one explicit render-only mapping of the field label “Firm” to “Organization”. All remaining changed tokens in these directories were strings or template text. Review those substitutions for display text, owner references, markup and the emblem. This check alone cannot prove semantic equivalence.
4. Compare schema definitions, migrations, Apps Script implementations and manifests, matching rules, persistence and calculations. Run [packaged regression tests](TESTS.md) against synthetic data. Rebuild the public copy in a fresh directory and compare all six outputs against its own release fingerprints.

## Targeted differences since RC1

RC2 applies four release fixes. In `crm/src/store.js` a fresh installation switches into protected mode on the first ordinary write and the restore path refuses to erase protected data. `crm/web/app.js` refreshes the visible controls for that save. `crm/src/worker.js` discards a bounded oversized request before refusing it. The byte limit is unchanged. The connector uses Zod 4.6.6 and its public type interfaces to retain compact descriptions. The original full validator still runs before the CRM service. The connector version assertion now checks its own manifest.

Tests exercise both restore permissions and request boundaries. The sign-out check uses the browser session for the final HTTP 401 check. The existing Prep regression now expects the protected database refusal (403) after a manual entry. No other product changes were included.

## Differences between RC2 and RC3

RC3 changes no application, connector, schema, script or image file. Rebuilding from source reproduces the six RC2 bundles byte for byte, with the same fingerprints in `release/SHA256.txt`. The complete list of changed files is below.

| Files | Change |
|---|---|
| `tests/release-guards.mjs` | One added check for the order of an oversized refusal |
| `tests/audit.mjs`, `tests/keep.mjs`, `tests/mail.mjs`, `tests/queue.mjs`, `tests/review.mjs`, `tests/scenes.mjs`, `tests/stage.mjs`, `tests/truth.mjs`, `tests/keep.py` | Dates follow the day the test runs. Every assertion is kept |
| `tests/auto.py` | Waits for the new email itself instead of any news panel |
| `tests/findings.mjs` | One comment reworded |
| `package.json`, `package-lock.json` | Version label and license field only. Dependencies are unchanged |
| `LICENSE`, `CONTRIBUTING.md` | MIT license, chosen by the owner |
| `README.md`, `CHANGELOG.md` and eight files in `docs/` | Results, findings and version references |

## Restoring the same sample in both editions

Restore one copy of the 49-contact sample dated 2026-12-30 into two freshly initialized local D1 databases using the packaged Workers. Sign in to each, perform the same authenticated schema 5 load and compare the returned record arrays. Read the underlying tables, sort complete rows within each table and compare all field values. Exclude runtime-managed SQLite tables, instance settings and derived cache entries.

The RC1 comparison matched across **1,492 rows in 45 tables**, including history and counters. All 27 table entries in the load response also matched. This establishes equivalence for the tested restore and load paths. It does not establish parity for untested external services.

## What changed

| Area | Public treatment |
|---|---|
| Identity | JonahOS Capital, existing JOS emblem in navigation, sign-in and favicon, a neutral owner prompt, and broader headings for contacts, applications and organizations. Original layout, navigation structure, themes and controls retained. |
| Server and connector messages | Neutral owner wording in validation messages and assistant help. The sign-in markup uses a generic account label. The key validation and cookie logic are unchanged. |
| Demonstration | Additional local-only generator and isolated D1 restore for 49 synthetic contacts. The legacy 34-contact sample stays in place for regression coverage. |
| Configuration | Example Worker and database names, empty local secrets, placeholder IDs. The public copy has no production settings or data. |
| Packaging | New release metadata, build helpers, direct local esbuild connector bundling, test runner, screenshot tooling, guides, contribution files and verification-only workflow. |
| Compatibility | Previous builds in `release/previous-*` are scrubbed compatibility fixtures. Their fingerprints describe the sanitized files. No historical deployment or commit is implied. |
| Test adaptations | Browser locators follow the new labels. Sample identities and fixture domains were sanitized. See the RC2 notes above for release-specific assertions. |

## What stayed the same

- All schema SQL, record types, IDs, field names, history format, matching and counting rules. The shared validation file differs by one refusal message. The other shared modules are byte-identical.
- Both Apps Script implementations and manifests. Mapped labels such as **Firms**, fixed sheet names, legacy backup identifiers and parser dictionaries stay intact. Some prompts and field options retain recruiting and finance terminology.
- The Worker entry point, record format, authentication checks, integration endpoints and assistant tool names and grants. No new permissions were added.
- A single owner, the same email export dependency, the same optional service binding and the same limits on undo and automatic actions.

## Distribution boundaries

Four files were excluded from the upstream package. `jonahos-live/patch.json` and `jonahos-test/patch.json` are integration overlays for another codebase. `scripts/live.mjs` and `scripts/patch.mjs` assemble those overlays. The separate operational connector was never bundled as a full source tree. The existing CRM service, test connector source and integration tests remain available. The private upgrade test explicitly skips when the separate build is absent.

Private workbooks, records, exports, operational URLs, earlier source ZIPs, generated credentials, test logs, development databases and dependency directories are outside this distribution. No private system was modified. Optional integrations require independent setup and verification.

