# Maintainer checklist

## GitHub About

**Repository** — `JonahO-Dev/jonahos-capital`

**Description**

An intelligent recruiting and relationship management platform for tracking applications, managing professional networks and maintaining meaningful connections.

**Topics**

`personal-crm` · `relationship-management` · `recruiting` · `job-search` · `application-tracker` · `career-development` · `interview-preparation` · `networking` · `self-hosted` · `cloudflare-workers` · `cloudflare-d1` · `google-apps-script` · `google-sheets` · `model-context-protocol` · `javascript` · `jonahos`

Leave the homepage blank until an approved public demo exists.

## Approval gates

- [ ] Confirm the repository name, description, candidate version and historical ordering.
- [x] Decide the license. The owner chose [MIT](../LICENSE) for the code on December 30, 2026. Dependencies keep their own licenses.
- [ ] Review [the four fixes and outstanding external checks](findings.md). Require a passing clean run, or explicitly document each exception before a release.
- [ ] Verify all screenshots, settings placeholders and generated assets with fictional records. Recheck dependency advisories against both lockfiles, including the [known one](DEPENDENCIES.md) in development tooling. Review every staged path for private material and credentials.
- [ ] Check a new installation and backup restore. Verify live integrations only in separately authorized isolated accounts.
- [ ] Enable private vulnerability reporting, a protected default branch and required review for releases. Confirm workflow permissions are read-only and no deployment secrets exist.
- [ ] Review the local files with the owner. Obtain explicit approval before creating a remote, pushing, publishing, deploying, tagging or opening a public release.
- [ ] After approval, verify GitHub renders the README, gallery and diagrams, run CI and review the Logs and Security tabs. Publish the approved tag and attach a sanitized ZIP and checksum only when checks are satisfactory.

## Version and release procedure

Use semantic versions. Breaking contracts require a major increment after 1.0. Compatible features increment minor and fixes increment patch. Before 1.0, document breaking changes explicitly in minor releases. Use `-rc.N` for candidates. Treat the current public candidate separately from the upstream application number. Retain the verified [historical inventory](versions.md) without generating old tags or invented commit dates.

For each subsequent candidate, update both package manifests consistently, write release notes, record compatibility and run the following in a clean checkout with browser dependencies installed.

```bash
npm ci
npm --prefix jonahos-test ci
npm run build:copy
npm run release
npm run demo:build
npm run verify -- --browser
npm run screenshots
git status --short
git diff --stat
git diff --check
```

The `release` script freezes local Worker files only. Check that no credentials appear in screenshots. In an already reviewed repository, build the ZIP from an approved local commit with `git archive --format=zip --prefix=jonahos-capital/ -o ../jonahos-capital.zip HEAD`. Extract to a fresh directory and repeat installation before uploading. A draft ZIP is never a substitute for owner approval.
