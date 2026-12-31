# JonahOS Capital 0.6.0-rc.3

**Release candidate · based on application 0.6.0, schema 5**

The public edition packages the existing single-owner application for people managing a job search or keeping in touch between searches. The JOS mark appears at sign-in, in navigation, in the page icon and in the README. Public directory labels, search prompts and examples now span multiple industries.

## Changes since RC2

- The full local verification now passes from a clean copy, including every browser suite. RC2 was packaged before that run finished.
- Tests no longer depend on the weekday, the hour or the week they were written. The application was correct in each case. See [the findings](findings.md).
- The oversized-request regression now detects removal of the fix every time.
- The application bundles are byte-identical to RC2.

## Changes since RC1

- The first ordinary save in a fresh database protects it from reset and replacement. Explicit samples remain disposable.
- The Worker discards a bounded amount of rejected input before sending the size refusal, keeping the original request limit.
- The optional connector uses Zod 4.6.6. Its self-test checks the version reported by the service against the package manifest.
- Regression checks cover first-save protection, browser controls, backup mode and response integrity. See [release findings](findings.md).

## What to try first

- Run `npm ci`, `npm run build` and `npm run demo`. Sign in with the temporary key shown locally. Look up Elia Fern, review a promise and inspect the history.
- Visit **Pipeline**, open the two Penhallow roles and try a different requisition. Then open **Prep** to compare real interview records with practice sessions.
- Follow an introduction on the network map or open the question queue for an ambiguous update.

The release includes the Worker and web source, D1 definitions, historical compatibility fixtures, Google scripts, the optional synthetic MCP test connector, a standalone preview generator, a browser capture script and a reproducible verification workflow.

## Compatibility

No database migrations were introduced for the public edition. Version 5, backup identifiers, integration field mappings, tool names, stage calculations and the parser remain compatible at the source level. Some internal names and Sheet labels remain finance-specific. The newer demonstration is additive. The original fixture remains available for regression tests.

## Review before publishing

Read [the test report](TESTS.md), [known findings](findings.md), [comparison](comparison.md) and [publication checklist](publication.md). The package includes no operational account, production connector, live mailbox or synchronized spreadsheet. No hosted demo or public tags have been created. The code is released under the [MIT License](../LICENSE).
