# Release findings

## Addressed in 0.6.0-rc.2

1. **Fresh database protection.** In RC1, adding a contact to an empty installation left the database resettable. Now the first successful ordinary write and its mode change share one D1 batch. A manual-only RC1 copy is protected on the next authenticated page visit. A reset against a populated protected copy returns HTTP 403. Start empty, add a contact and check settings immediately. A backup should have `made_up: false`. Reopen and verify the record remains. Explicitly restored demo data stays disposable. See [operations](operations.md).
2. **Connector version.** RC1 expected `0.6.0-test` while the connector served `0.8.0-test`. Run `npm --prefix jonahos-test test` after building. It now compares the actual response with the independent connector manifest. The connector version did not change.
3. **Oversized request.** A rejected 1,100,000-character note could close the local connection before the client read the HTTP 400 response. For declared sizes up to 128 KiB beyond the limit the Worker now discards incoming bytes without parsing or saving, then returns the same size refusal. Larger declared bodies still receive immediate rejection. The original limits are unchanged. Run `RELEASE=1 node tests/release-guards.mjs`. It checks one byte above the limit, eleven larger requests, no writes, and a successful exact-limit request. The broken connection only happens now and then, so since RC3 the same test also checks the order: the refusal must arrive after the client has finished sending. That check fails every time if the fix is removed. A body more than 128 KiB over the limit is refused at once, and its client may see a closed connection instead of the message. Nothing is saved in either case.
4. **Connector dependency.** RC1 used Zod 3.25.76. Both the direct connector dependency and its resolved graph use 4.6.6, the patched release for [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Run `npm --prefix jonahos-test ls zod --all` to inspect the installed tree. This targeted update is not a comprehensive dependency audit.

## Addressed in 0.6.0-rc.3

These were defects in the tests. The application gave the correct answer each time, and no application file changed.

- **Tests tied to the week they were written.** `queue.mjs`, `mail.mjs`, `review.mjs` and `truth.mjs` placed records relative to the real date but saved them as of December 29, 2026. `audit.mjs` booked a future interview on a literal January 15, 2027, and one email in `scenes.mjs` extended a deadline to January 20, 2027. The application rightly refuses a finished step in the future, so `queue.mjs` and `mail.mjs` would have failed on every date from January 1, 2027, and the others some weeks later.
- **Tests that depended on the weekday or the hour.** The sample moves weekend appointments to Monday, which two checks in `keep.py` ignored. One of them failed on Thursdays and Fridays, the other on every day except Wednesday and Thursday. Check K30 in `keep.mjs` mixed New York and Los Angeles dates and failed from 9 PM to midnight Pacific time.
- **A timing race.** A check in `auto.py` sometimes read a panel before the update it was waiting for had arrived. It now waits for that update.

## Known and accepted

- **A save during a sample load.** On an empty installation, if one device confirms **Load made-up records** in the same instant as another device saves the first contact, both can be accepted. The contact is stored, but the load stops with an error, and trying the load again removes the contact. A contact saved before the load begins is safe, because the load is then refused.
- **Development tooling.** The local runtime now resolves `ws` 8.23.4 through a scoped override. Check the installed version with `npm ls ws` after upgrades. See [dependencies](DEPENDENCIES.md).

## External checks carried forward

## 5. Sync and backup have different failure modes

**Rebuild caution, inherited from the project notes and script inspection.** In a separate evaluation Sheet, edit a supported cell and inspect the menu handling for **Rebuild every tab**. It does not first send local edits through sync. A rebuilt view can therefore hide pending edits. Use **Sync now**, verify the corresponding website record and only then rebuild. A live Google host was not exercised.

**Drive upload remains unverified.** A prior operational report recorded a failed Drive backup after the CRM responded. The cause is unresolved. The simulated tests cannot establish that a Drive ZIP is written. In a separate, authorized evaluation account, run `backup` manually after a sample change, check for a new ZIP, extract the JSON and restore it to an empty instance. Retain local exports as an independent recovery route.

## 6. External verification remains open

The test connector and a production memory service have different version lines. Do not replace an existing service with the bundled test Worker. Review project and write scopes again whenever an assistant reconnects. Tool discovery limits, scheduled assistant access, cloud resource consumption and real provider consent have not been established on this edition. The public shared-memory repository alone does not supply these CRM tools. No automatic Dot briefing is installed.

[Verification report](TESTS.md) · [Security](../SECURITY.md) · [Publication gates](publication.md)

