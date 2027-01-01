<p align="center">
  <img src="docs/images/jos.png" width="92" alt="JonahOS emblem" />
</p>

<h1 align="center">JonahOS Capital</h1>

<p align="center">
  <strong>Track the opportunity. Remember the person.</strong><br>
  A self-hosted workspace for applications, interviews and the relationships you keep between job searches.
</p>

<p align="center">
  <img alt="Release candidate 0.6.0-rc.3" src="https://img.shields.io/badge/release-0.6.0--rc.3-422048?style=flat-square" />
  <img alt="Cloudflare Workers and D1" src="https://img.shields.io/badge/Cloudflare-Workers_%2B_D1-b74312?style=flat-square" />
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES_modules-422048?style=flat-square" />
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-19654b?style=flat-square" />
</p>

<p align="center">
  <a href="#try-it-locally">Quick start</a> ·
  <a href="docs/gallery.md">Screenshots</a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="docs/install.md">Step-by-step setup</a> ·
  <a href="docs/integrations.md">Integrations</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="SECURITY.md">Security</a>
</p>

Capital helps students and professionals keep applications, contacts, conversations and follow-ups in one place. Follow a software engineering interview, compare consulting offices or prepare for an investment banking assessment. When recruiting slows down, the same workspace remembers the introductions, promises and personal milestones that matter to you.

![JonahOS Capital walkthrough showing applications, contacts, follow-ups, the network map, interview prep, insights, questions, undo and dark mode](docs/images/capital-tour.gif)

<p align="center"><em>A 38-second tour of all nine tabs with fictional data. <a href="docs/gallery.md">Browse the screenshots</a></em></p>

[Download ZIP](https://github.com/JonahO-Dev/jonahos-capital/archive/refs/heads/main.zip) · [Version history](CHANGELOG.md)

**[First installation →](docs/install.md)** Try the local website first. Then connect a private Cloudflare database, a Google Sheet or an approved mail export.

<details>
<summary>View the Today dashboard</summary>

[![Today in JonahOS Capital with the next interview, a decision to review and recent updates](docs/images/today.png)](docs/gallery.md)

</details>

**Evaluation release.** The demo uses fictional records. On a fresh database, the first ordinary save protects your records from a sample reset. An explicitly loaded demo stays disposable. [Read the recovery guide](docs/operations.md) before using your own data.

## Try it locally

Use Node.js 24 and a new directory. From the repository root, run

```bash
npm ci
npm run build
npm run demo:build
npm run demo
```

Open [https://localhost:8799](https://localhost:8799) and sign in with the temporary key printed in your terminal. The local certificate is self-signed. Stop with Ctrl+C to discard the database. The [installation guide](docs/install.md) covers the certificate, an empty database and optional deployment.

**Prefer one file?** After building, run `npm run demo:build` and open `demo/dist/JonahOS-Capital-Demo.html`. The interactive preview runs in the browser. Reload to discard record edits. Use the local Worker to verify sign-in, storage and recovery.

### A two-minute tour

1. **Follow an application.** Open Pipeline and compare the two Penhallow roles. Open Questions to see why a message without an office or requisition needs a decision.
2. **Trace a connection.** In Network, follow Jae Bayleaf’s introduction to Amaya Larkspur. Find the associated organization and look at the map.
3. **Try a personal CRM.** Find Elia Fern in Contacts. Review your last walk and the promise about two prints. Log a conversation, then use History to undo it. Elia needs no employer or application.
4. **Prepare for an interview.** Open Prep and practice one question. Check Insights afterward. A practice session is separate from an interview result.

The expanded sample contains **49 contacts, 21 organizations, 21 applications, 21 conversations and six introductions**. It includes finance, technology, product, consulting, marketing, research, founders, mentors, alumni and friends. One owner tracks their own opportunities and relationships.

## From first contact to follow-up

### Keep roles and offices separate

[![Application pipeline with roles grouped by stage](docs/images/pipeline.png)](docs/guide.md)

Track distinct requisitions, organization limits, assessments and actual rounds. Scheduled interviews stay separate from completed ones. Open a number in Insights to see the records behind it.

| Remember a conversation | See who introduced you |
|---|---|
| [![A personal contact with a promise and no job application](docs/images/friend.png)](docs/RELATIONSHIPS.md) | [![Relationship map with people and recorded connections](docs/images/map.png)](docs/gallery.md) |
| Set a pace for staying in touch, record news and follow through on promises. | Distinguish a suggestion from an introduction that actually happened. |

| Prepare for the next round | Review changes |
|---|---|
| [![Upcoming interview preparation](docs/images/prep.png)](docs/PREP.md) | [![Change history with eligible undo actions](docs/images/history.png)](docs/operations.md) |
| Practice a case, review weak topics or take a brief into an assistant chat. | Inspect the source and prior version of a save. Undo eligible changes. |

<details>
<summary><strong>Light and dark themes on a phone</strong></summary>
<p align="center">
  <img src="docs/images/phone-today.png" width="30%" alt="Today in light mode on mobile" />
  <img src="docs/images/phone-dark.png" width="30%" alt="Today in dark mode on mobile" />
  <img src="docs/images/phone-follow-up.png" width="30%" alt="Follow-ups on mobile" />
</p>
</details>

[See all 31 product screenshots and how to reproduce them →](docs/gallery.md)

## What runs where

```mermaid
flowchart TD
  Browser[Owner in browser] -->|HTTPS| Worker[Capital Worker]
  Sheet[Optional Google Sheet] <-->|Sync| Worker
  Index[Exported mail in Drive] --> Script[Optional mail script]
  Script -->|Selected updates| Worker
  Client[Optional assistant] -->|OAuth and MCP| Connector[Compatible connector]
  Connector -->|Private service binding| Worker
  Worker --> Rules[Shared rules]
  Rules --> DB[(D1 records and history)]
```

The browser and Worker share JavaScript definitions for records and calculations. The Worker validates changes, detects stale edits and stores revisions in Cloudflare D1. Local development uses esbuild and Miniflare. No Google account, model key or hosted backend is required for the demo.

| Component | Purpose | Setup |
|---|---|---|
| `crm/web` · `crm/src` · `crm/shared` | Interface, authentication, API, validation, analysis | [Install](docs/install.md) |
| `crm/migrations` | Generated SQL and automatic schema updates | [Schema 5](docs/SCHEMA.md) |
| `sheet` | Optional Google Sheets editing and backup script | [Sheet setup](sheet/README.md) |
| `mail` | Optional processing of an existing Drive email export | [Index and file format](mail/README.md) |
| `jonahos-test` | Optional, isolated OAuth and MCP reference for synthetic testing | [Consent and tool access](docs/integrations.md) |
| `demo` · `tests` · `release` | Sample generator, verification suites and compatibility bundles | [Test results](docs/TESTS.md) |

### How records fit together

A contact can stand alone. A role belongs to an organization. Applications, assessments and rounds retain the identity of the role, while conversations and introductions belong to the relationship history. Schema 5 defines 42 record types and five supporting tables for changes, revisions, counters, settings and cached answers. [Architecture](docs/ARCHITECTURE.md) · [Data dictionary](docs/SCHEMA.md) · [Dependencies](docs/DEPENDENCIES.md)

## Privacy and recovery

- One owner controls the instance. Protect the owner key and use independent credentials for the Sheet and mail integrations. Review the [security model](SECURITY.md).
- The email script reads indexed exports in Drive. It requires an existing export process and Drive permissions. It cannot connect directly to your inbox.
- Review the text of an assistant handoff before pasting it into a chat. Automated access requires a separately configured, trusted CRM connector. The test connector is for isolated evaluation.
- In **Theme and settings**, download a backup. It includes history and is unencrypted. Rehearse restoration in a second empty database and verify counts and contact histories. [Import, recovery and upgrades](docs/operations.md)

## Verification and limitations

In the RC1 local 49-contact sample, a full authenticated load measured **72.33 ms median** and **158.67 ms p95** over 30 measured requests. An unchanged response measured **12.13 ms median**. These timings measure the local Worker and response body, excluding browser rendering and internet latency. [Method and reproduction](docs/PERFORMANCE.md)

The full local workflow passes from a clean copy, including email matching, duplicate prevention, authorization, migrations, undo and the browser suites. The connector checks its version against its manifest and uses patched Zod 4.6.6. The starter question bank and some fixed integration terms remain finance-specific. The same workflow passes on GitHub Actions. Live Google services and external assistant accounts have not been verified for this candidate. [Results](docs/TESTS.md) · [Known issues](docs/findings.md) · [Edition comparison](docs/comparison.md)

## Release and roadmap

This candidate derives from application 0.6.0. Before a first public release, review the [release findings](docs/findings.md) and validate backup recovery in an isolated Google account. The candidate adds no product features.

[Release notes](docs/release-notes.md) · [Changelog](CHANGELOG.md) · [Version inventory](docs/versions.md) · [Publication checklist](docs/publication.md) · [Contributing](CONTRIBUTING.md)

## License

Released under the [MIT License](LICENSE). Dependencies keep their own licenses.

## Part of JonahOS

[JonahOS Memory](https://github.com/JonahO-Dev/jonahos-shared-ai-memory) carries project context between assistants. Capital manages the underlying career and relationship records. Dot, the chief-of-staff project, can use an authorized connector where configured. These projects run independently. The optional Memory adapter uses a private service binding and a separate CRM grant.
