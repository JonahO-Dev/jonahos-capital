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

## WebSocket dependency in local development

Miniflare 5.20261217.1 requests `ws` 8.23.1. The root project and the optional `jonahos-test` connector each use a scoped npm override to select `8.23.4` for that dependency to address [GHSA-25qv-j4h4-x525](https://github.com/advisories/GHSA-25qv-j4h4-x525) and [GHSA-8862-65x6-997w](https://github.com/advisories/GHSA-8862-65x6-997w). Wrangler uses the same local runtime. The website, hosted Worker and reference connector bundles do not include it.

Run `npm ci`, then `npm ls ws` and `npm audit`. Check the resolved version before starting a demo. Retire the override once the upstream toolchain includes a patched version and the clean install, audit and test suites pass.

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

