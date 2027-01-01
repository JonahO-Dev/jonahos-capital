# Changelog

This history covers the public edition and the application builds that preceded it. See [evidence by build](docs/versions.md) for source coverage. Dates below refer to development builds in Pacific time.

## Local development update

- Updated Miniflare’s development-only `ws` resolution from `8.23.1` to `8.23.4` for [GHSA-8862-65x6-997w](https://github.com/advisories/GHSA-8862-65x6-997w) and [GHSA-25qv-j4h4-x525](https://github.com/advisories/GHSA-25qv-j4h4-x525).
- Run `npm ci`, `npm ls ws` and `npm audit` at the root. Repeat in `jonahos-test` if using the reference connector. Application code, storage and permission scopes are unchanged.

## Installation and walkthrough

- Added [ZIP and local setup instructions](docs/install.md), including the preview build, the Cloudflare Worker, optional Google Sheets sync and mail export.
- Linked the [nine-tab walkthrough](https://github.com/JonahO-Dev/jonahos-capital/commit/fb3eba1bb811c1b386537aad3687c6db90825106) from the README. Kept the [installation reference](docs/installation-reference.md) for operators.

## 0.6.0-rc.3 · Public candidate

- Completed the verification that RC2 left unfinished. The six application bundles are byte-identical to RC2.
- Corrected tests that only passed on certain days or at certain hours. Two suites would have failed on every date from January 1, 2027.
- Added a release regression that fails whenever the server answers an oversized request before the client has finished sending it.
- Added the MIT License.
- Updated the verification report, findings, dependency notes and comparison. No application, connector, schema or permission changes.

## 0.6.0-rc.2 · Superseded candidate

- Protect fresh installations on first save. Keep sample resets available only for empty or explicitly fictional installations.
- Preserve the size refusal when a local client is still transmitting a moderately oversized request.
- Update the isolated connector to Zod 4.6.6 and check the reported version against its own package.
- Add release regressions and update verification and operator notes. No schema or permission changes.

## 0.6.0-rc.1 · Capital public edition

- Branded the existing application as JonahOS Capital. Added the JOS mark and broadened contact, organization, conversation and application labels.
- Packaged a cross-industry fictional sample, a disposable D1 demo and a standalone offline preview. The original recruiting regression dataset remains available.
- Added a real-screen gallery, installation and recovery guides, privacy disclosures, test tooling and repository templates.
- Separated example configurations from operational overlays. No new CRM schema, stages, permissions or calculation rules.

## 0.6.0 · 2026-12-30

Relationships introduced contact cadence, personal news, milestones, writing rules and one-step conversation logging. Added four relationship tools and extended the Sheet layout. Corrections covered new contacts, receipts, assessment deadlines, exact times, closed applications, planned conversations, large requests, separate notes, debrief matching and tool descriptions.

## 0.5.1 · 2026-12-30

Corrected an explanation that could attribute a practice question to an unrelated interview. The existing preparation regression coverage includes this case.

## 0.5.0 · 2026-12-30

Added interview debriefs, topics, questions, progress, mock sessions, feedback, mistakes, stories, briefs and practice permissions. Separated practice evidence from actual interviews.

## 0.4.1 · 2026-12-30

Addressed corrections, reviews still in progress, job offers, conflicting requisitions, offices, years and roles, and updates for unsaved applications. Only a receipt can start an application automatically.

## 0.4.0 · 2026-12-29

Introduced email classification over an existing Drive export, recent automatic activity, an unread-message queue, assessment tracking and application limits.

## 0.3.1 · 2026-12-29

Improved program-title matching, expanded organization names, unknown-role receipts against limits, past jobs, shared groups, introduction context and ended-application summaries.

## 0.3.0 · 2026-12-29

Added network views, call preparation, the shared question queue, two-way Sheet sync, schema 3 and incremental loading. Compiled build recovered from later distributions.

## 0.2.1 · 2026-12-29

Corrected follow-ups across cycles and origins, requisition comparisons, ambiguous office updates and repeat events phrased differently.

## 0.2.0 · 2026-12-29

Limited email credit to the recorded origin, matched application details separately and counted only completed interview rounds. Kept unresolved events as questions.

## 0.1.0 · 2026-12-28

First versioned Worker, website and synthetic records. Earlier tracker and audit artifacts are outside the public package.
