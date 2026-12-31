# Verification report

**0.6.0-rc.3 · 30 December 2026, Pacific time · local verification**

**Result.** The complete workflow, browser suites included, passes from a clean extraction and installation of this candidate. All 14 server-side suites, the name check, the connector test and nine browser suites passed in one run with no failures. Every record was synthetic. Cloudflare deployments and external accounts were not used.

The environment was Linux with Node 24.24.0 and Python 3.13. The browser suites ran on Playwright 1.63.0 with its Chromium 159, because that environment supplies its own browser. `requirements-dev.txt` pins 1.62.0. The [hosted workflow](https://github.com/JonahO-Dev/jonahos-capital/actions/workflows/verify.yml), with Python 3.12 and the pinned Playwright 1.62.0, then passed the same checks on the first push.

The first complete run of RC2 found two failures, one in `keep.mjs` and one in `keep.py`. Both were date assumptions in the tests. Checking other dates found more of them. [The findings](findings.md) list each cause. No assertion was removed or loosened.

## Packaged application suites

Counts are the named checks each runner reports. All passed in the same run.

| Script under `tests/` | Result | Scope |
|---|---:|---|
| `server.mjs` | 29/29 | Sessions, origin, atomicity, duplicate requests, conflicts and input size |
| `findings.mjs` | 44/44 | Prior defect reproductions |
| `truth.mjs` | 6/6 | Application matching including 360 synthetic messages |
| `review.mjs` | 35/35 | Historical compatibility, migrations and data handling |
| `audit.mjs` | 61/61 | Follow-ups, origin, roles, requisitions, rounds and regression cases |
| `queue.mjs` | 19/19 | Clarification queue, deferral and repeat handling |
| `sheet.mjs` | 34/34 | Editable cells, sync retries and conflicts with a simulated Sheet |
| `mail.mjs` | 57/57 | Receipt matching, corrections, deduplication and review queues |
| `prep.mjs` | 36/36 | Interview preparation and evidence |
| `keep.mjs` | 31/31 | Relationship history, cadence, promises and reminders |
| `stress.mjs` | 4/4 | Large synthetic dataset |
| `assistants.mjs` | 10/10 | Local consent, scopes, tools and private binding |
| `capital.mjs` | Passed | Expanded sample, key protection, integrity, date boundaries, no-application note, idempotency and undo |
| `release-guards.mjs` | Passed | First-save protection, request limits and sample resets |
| `jonahos-test/tests/verify.mjs` | 15/15 | Connector sign-in, scopes, versions, history and files |

The 12 inherited CRM runners account for 366 checks. The Capital runner checks the expanded demo independently. The source name check passed. The connector's own memory test is separate from the ten CRM integration checks.

## Browser and display

| Suite | Passed |
|---|---:|
| `site.py` | 22 |
| `actions.py` | 39 |
| `forms.py` | 38 |
| `network.py` | 51 |
| `auto.py` | 34 |
| `prep.py` | 64 |
| `keep.py` | 64 |
| `protection.py` | Passed |

The seven suites with counts make 312 checks. `contrast.py` inspected 320 page, dialog and theme combinations across five palettes in light and dark modes. It reported zero problems with a minimum sampled ratio of 5.55. This automated text check is only part of an accessibility review.

In RC1 the standalone HTML also opened with no network requests and displayed a contact without an organization on 1366 × 820 light and 390 × 844 dark viewports. The [31 gallery captures](gallery.md) came from the RC1 local Worker. RC2 and RC3 include no visual changes, so the captures were kept.

## Release regressions

- `tests/release-guards.mjs` checks a body exactly at the limit, twelve oversized attempts, a client that is still sending when it goes over the limit, no partial writes, a replay, prior manual data, undo, refusal of both replacement modes and explicit demo reset.
- `tests/protection.py` signs in with a temporary key, adds a contact, verifies the controls disappear without a refresh, checks the downloaded backup and reloads.
- `npm --prefix jonahos-test test` checks the version announcement against the connector manifest and exercises memory permissions. All 15 connector checks passed. Zod 4.6.6 is the only resolved Zod version in the connector package.
- The first Zod 4 build increased the serialized tool descriptions to 20,293 characters. The adapter now uses the public Zod 4 type interfaces. The same test measured 18,653 characters under its 19,000-character cap, with all ten assistant tests passing.

## Separate checks of the four fixes

These were written for the review, apart from the packaged tests, and ran against the packaged bundles. They are described here and not shipped.

| Fix | What was tried | Result |
|---|---|---|
| First save | First saves from the website, an assistant, the Sheet and the email script. Refused saves, settings and starter questions. Interrupted restores. Databases from 0.2.1, 0.4.1 and 0.5.1. Forty races against a sample load | Protected in every case that saves a record. Nothing already accepted was removed by a race |
| Connector version | The announced version changed on purpose | The self-test failed, as it should |
| Zod 4.6.6 | The same connector source on Zod 3.25.76 and 4.6.6 with 7,200 valid, boundary and malformed calls | Same tools, schemas, permissions and accept or refuse result every time. Only the library's own error wording differs |
| Oversized request | Fifteen attempts at each of three sizes, a slow client, an unstated length, 8 MB bodies, and the sign-in, email and cross-site doors, all over local TLS | Readable refusal up to 128 KiB over the limit, and nothing saved at any size |

Each fix was then removed in a throwaway copy. The packaged tests caught the first-save, version and tool-description cases. They missed the oversized-request case, which is why RC3 adds the order check.

## Dates

The date-sensitive suites also ran in scratch copies with a shifted clock, on dates from January 1, 2027 to February 29, 2028. These covered every weekday, late evening in Los Angeles, the spring clock change and a leap day. This looked for hidden assumptions in the tests. The results above come from a normal clock.

## Reproduce

Use [the development prerequisites](install.md) and run the following from a clean checkout. The verification wrapper tests the packaged files with `RELEASE=1`, checks the six build fingerprints, runs the additional tests, and reports failed runners at the end. It detects printed Python failures even when the process returns zero.

```bash
npm ci
npm --prefix jonahos-test ci
npm run build
npm run build:copy
npm run demo:build
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run verify -- --browser
```

For individual suites in Bash, use

```bash
export RELEASE=1 CLOUDFLARE_CF_FETCH_ENABLED=false
export NODE_OPTIONS=--dns-result-order=ipv4first
npm test
npm run test:audit
npm run test:capital
npm run test:sheet
npm run test:mail
npm run test:assistants
npm --prefix jonahos-test test
node tests/release-guards.mjs
python tests/protection.py
python tests/site.py
python tests/contrast.py
```

Do not advance the system clock to force a result. Supply an appropriate test `day` when a fixture deliberately saves a later date.

## Comparison limits

The recovered 0.6.0 build reproduced six matching upstream files. On that isolated build, the oversized-request failure also occurred. Its email and contrast runs hit local timeouts. Both suites completed on the public candidate. The upstream and RC1 connector self-tests failed on the same version assertion. Since RC2 the test verifies that the response matches the connector package version. The RC1 archive was not available for RC3, so the RC1 to RC2 differences are as recorded by that review.

`npm run test:live` returned a skip because the private connector was absent. No real mail, Sheet, Drive upload, OAuth account, production deployment, hardware phone or cloud latency was tested. A skipped test is excluded from the pass counts. [Performance](PERFORMANCE.md) · [Findings](findings.md) · [Edition comparison](comparison.md)

