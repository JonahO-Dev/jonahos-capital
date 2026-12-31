# Recovered version inventory

The source of the public candidate is the 0.6.0 application distribution. Its archive matched the handoff SHA-256. The original clean build reproduced all six packaged files exactly. For nine versions, all six packaged files also matched the corresponding snapshot retained in 0.6.0. For 0.3.0, the retained build and the change log provide the evidence available.

| Application | Evidence recovered | Bundles changed from prior version | Principal change |
|---|---|---|---|
| 0.1.0 | Source and build | Initial six | Single-owner CRM |
| 0.2.0 | Source and build | All six | Outreach, matching and actual rounds |
| 0.2.1 | Source and build | UI, sample, both shared files, Worker | Mixed origins, cycles, role ambiguity |
| 0.3.0 | Retained build | All six | Network, questions and Sheets |
| 0.3.1 | Source and build | UI, both shared files, Worker | Names, limits and introductory context |
| 0.4.0 | Source and build | All six | Email processing |
| 0.4.1 | Source and build | UI, both shared files, Worker | Email corrections and identity matching |
| 0.5.0 | Source and build | All six | Interview preparation |
| 0.5.1 | Source and build | Both shared files, Worker | Practice explanations |
| 0.6.0 | Source, build and rebuild | All six | Relationship management |

“Both shared files” means the module and the copy served to browsers. A changed bundle can include a new content fingerprint. Feature descriptions follow the recovered change log and implementation, not an assumption that every changed byte is a feature.

The predecessor HTML/SQLite tracker, audit ledgers and historical ZIP archives stay outside the distribution. `release/previous-*` holds synthetic, label-sanitized compatibility fixtures for older database tests and stable bundling. Their local checksums cover the distributed versions. They are not archived live deployments. The test connector has its own package and version line.

RC1 introduced the distribution. RC2 covers only [four release findings](findings.md). RC3 completes their verification and changes tests and documents, with the same six bundles as RC2. The proposed name `0.6.0-rc.3` belongs to the public repository. No claim is made that previous official GitHub releases exist. The maintainer will decide how to organize history.
