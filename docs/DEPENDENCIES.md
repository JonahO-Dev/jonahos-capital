# Dependencies and configuration

The core Worker and browser bundle use first-party JavaScript, CSS and platform APIs. The demo needs no hosted fonts, analytics client, account or model subscription. The optional reference connector has separate runtime dependencies. Review [security](../SECURITY.md) before installing it.

| Purpose | Package and version | Part of the hosted application |
|---|---|---|
| JavaScript bundling | esbuild 0.28.2 | Build only |
| Cloudflare management | Wrangler 4.177.0 | Operator tool |
| Local Workers and D1 | Miniflare 5.20261217.1 | Local only |
| Source checks | acorn 8.19.2 and eslint-scope 8.4.0 | Development |
| Browser checks and captures | Python 3.12 with Playwright 1.62.0 | Development |
| OAuth | @cloudflare/workers-oauth-provider 1.5.0 | Optional connector |
| Model Context Protocol | @modelcontextprotocol/sdk 1.32.3 | Optional connector |
| Validation | Zod 4.6.6 | Optional connector, patched |

## Known advisory in development tooling

As of December 30, 2026, `npm audit` reports high-severity denial-of-service advisories for `ws` 8.23.1, including [GHSA-25qv-j4h4-x525](https://github.com/advisories/GHSA-25qv-j4h4-x525). Miniflare 5.20261217.1 pins that version, and it was the latest Miniflare release on that date. Wrangler uses the same Miniflare. The package runs only in local development and tests. It is not in the Worker, the website or the connector bundle, and `npm audit --omit=dev` reports no vulnerabilities in either lockfile. Do not accept the `npm audit fix --force` suggestion, which moves Miniflare back two major versions. Update Miniflare and Wrangler together once a release includes `ws` 8.23.4 or later.

## Install and check

The root and `jonahos-test` lockfiles are independent. Run `npm ci` at the root and `npm --prefix jonahos-test ci` when testing assistant access. Install browser prerequisites with [the development steps](install.md).

## Configuration locations

| File or store | Contents |
|---|---|
| `.env.example` | Local testing flags |
| `crm/.dev.vars.example` | Empty owner-key template for an isolated sandbox |
| `crm/wrangler.jsonc` | Example Worker and D1 binding. Copy to the ignored local filename before setting account-specific IDs. |
| Cloudflare Worker secret | `OWNER_KEY` for your own instance |
| `sheet/Code.gs` | `SITE` for the private spreadsheet script |
| `mail/Code.gs` | `SETTINGS` for the existing mail export, with the mail credential stored in Script Properties |

Schema generation uses `crm/shared/model.js`. Version checking and additive setup run on first use. The [schema reference](SCHEMA.md) and SQL are generated from the same definition. See [operations](operations.md) before upgrades.

