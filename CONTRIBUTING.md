# Contributing to JonahOS Capital

Start with the [local guide](docs/install.md). Keep experiments in a new directory with fictional data. Report defects with the smallest interaction that reproduces them. Use a private reporting channel for security findings.

## Before opening a change

1. Identify the rule, screen or integration that owns the behavior. The canonical field definitions live in `crm/shared/model.js`. Make schema proposals separately and explain how an earlier backup will load.
2. Reproduce the failure with a synthetic record in `tests/`. Prefer explicit dates and time zones. Distinguish a requested interview, a scheduled round, a completed interview and practice.
3. Run `npm run build`, `npm run build:copy`, then `npm run verify -- --browser`. The command compares the published snapshot with the local build. When intentionally changing the snapshot, run `npm run release` in your own working copy and review the generated diff. This only writes local files.
4. Report failing or skipped tests. Keep expected failures visible. Never weaken a permission check, a conflict assertion or a restore test to make CI green.
5. Include a generated screenshot if interaction changed. Check that it contains only invented records. Never attach sign-in material, mailbox files or real backups.

See the [review status](docs/TESTS.md) for the current baseline and the [release process](docs/publication.md) for versioning. Contributions are accepted under the [MIT License](LICENSE).
