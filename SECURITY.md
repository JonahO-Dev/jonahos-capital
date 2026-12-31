# Security and privacy

This is a single-owner application. Anyone who knows the owner key can act as the owner. Use a dedicated account and database for each installation. Review the [open findings](docs/findings.md) before considering a deployment.

## Report privately

Use **Security → Report a vulnerability** in the repository when enabled. If unavailable, ask the maintainer for a private reporting channel without disclosing the issue in public. Send the version, affected operation, expected protection and a minimal fictional reproduction. Exclude all real records, account IDs, credentials and authorization headers.

## Trust boundaries

- The Worker refuses access until it has a valid 64-character lowercase hexadecimal `OWNER_KEY`. It checks the owner at sign-in and uses a signed, expiring, Secure, HttpOnly, SameSite=Lax cookie. Replacing the key invalidates existing sessions. Sign out on shared devices.
- The browser talks to the same origin. Writes check the request origin and API headers. An authenticated user can download an unencrypted backup with prior versions. Undo keeps history. Treat archived records and backups as sensitive.
- The Sheets and email keys are separate. The Worker stores their fingerprints. In **Theme and settings**, disconnect or regenerate each key independently. Replacing the owner key alone does not revoke the integration keys.
- A bound Worker can call the CRM service directly. Only bind a connector you control. CRM grants and memory grants are separate. Application code cannot approve an offer through a CRM tool. Review any content before copying it to a third-party assistant.
- The Sheet script has current-workbook access and can manage Drive files it creates. The mail script has broad read access to Drive, reads indexed files and transmits selected recruiting information to the configured site. Both can make external requests. Inspect the manifests and code before authorizing. Never share the script or workbook with untrusted editors.
- The optional test connector pins Zod 4.6.6, the patched release for [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Keep it isolated and synthetic. The core CRM does not use Zod for runtime validation.

## If an installation is exposed

Disconnect integrations, revoke connector grants, rotate independent keys, check change history and compare a trusted backup in an isolated environment. Remove any accidentally published data from all copies and history. Assume anyone with an exported file can read it. Preserve incident evidence privately.
