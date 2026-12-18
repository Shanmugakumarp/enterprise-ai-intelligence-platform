# ADR-0017: First-release limitations and the claims they rule out

- **Status:** Accepted (living register, updated in place; see `docs/adr/README.md`)
- **Date:** 2026-12-18
- **Settles:** limitations record (backlog EAIP-003)

## Context

The plan cuts features and runs under two external constraints (no identity provider, no model access). The itemized cuts, hours saved, and spec gaps are in `ISSUE_BACKLOG.md` under "Cuts and what they cost". README, demo, and resume statements must stay true to what ships (§18: "Only retain statements that are true for the released version").

## Decision

The backlog's cuts table stays the record of what is missing and what it saved. This register maps each row of that table, and each constraint, to the public claims it rules out until the matching work ships:

| Limitation | Source | Do not claim | Lifted by |
|---|---|---|---|
| Development login only | ADR-0004 | Enterprise SSO, Entra ID, or production-grade authentication | EAIP-080 |
| Fake models | ADR-0006 | Answer quality, retrieval quality, or any evaluation score | EAIP-081, EAIP-062 |
| 30 evaluation cases | ADR-0012 | "50+ case evaluation suite" | Adding 20 more cases to the dataset (no issue scheduled) |
| Manual Azure deployment | ADR-0011 | CI/CD, continuous deployment, or infrastructure as code (CI alone is fine) | EAIP-074, EAIP-075 |
| No MongoDB adapter | EAIP-053 cut | MongoDB integration | EAIP-053 |
| No monitoring | EAIP-077 cut | Production monitoring or App Insights | EAIP-077 |
| No query rewriting | EAIP-035 cut | Query rewriting | EAIP-035 |
| Reduced admin and Data Analyst screens | EAIP-065 reduced, EAIP-052 cut | Operations dashboard, metrics views, dedicated data-analysis UI | EAIP-065, EAIP-052 |
| No saving Playground queries as eval cases | EAIP-064 cut | One-click eval case capture | EAIP-064 |
| No standalone approvals page | EAIP-051 merged into EAIP-050 | A dedicated approvals inbox or screen | A new issue |
| Internal calls authenticated only by an application-signed token | ADR-0019 | Managed-identity or Entra-secured service-to-service calls | EAIP-080 |

## Consequences

- README, demo script, and resume entry (EAIP-078, EAIP-079) are checked against this table before release.
- When an issue that lifts a limitation merges, its PR updates this table.
- Adding a cut means adding a row here and in the backlog's cuts table in the same PR.
