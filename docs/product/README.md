# Product requirements

Requirements derived from `BUILD_SPEC.md` §1–§3 and §16, adjusted for the cuts recorded in `ISSUE_BACKLOG.md`.

| Document | Contents |
|---|---|
| [user-stories.md](user-stories.md) | User stories per module with acceptance criteria, implementing issues, and status |
| [traceability.md](traceability.md) | Every §3 MVP feature and §16 portfolio-checklist item mapped to stories |
| [primary-scenario.md](primary-scenario.md) | The §1.3 payment-API investigation as a step-by-step acceptance script |

## Personas (§1.4)

| Persona | Typical use | Likely role (final names in EAIP-005) |
|---|---|---|
| Engineering developer | Uploads design docs, asks questions, tunes retrieval, runs evaluations | analyst |
| Site reliability / operations engineer | Investigates incidents, queries operational data, approves actions | analyst, approver |
| Technical support | Asks questions, rates answers | viewer |
| Engineering manager | Reads investigations and evaluation results, approves actions | viewer, approver |
| Platform administrator | Reviews pending approvals and audit history; users and roles are seeded, with no management screen | admin |

## Story status

- **Planned**: in a scheduled milestone (M1–M5).
- **Reduced**: delivered with less than the spec asks; the gap is named in the story.
- **Blocked**: scheduled, but its outcome waits on an external prerequisite (identity provider or model access).
- **Deferred**: cut, or blocked and unscheduled; the issue sits in the `Deferred` milestone with its recorded cost.

## Non-goals for the first release (§2.2)

Quoted from `BUILD_SPEC.md` §2.2:

- Training a foundation model from scratch.
- A fully autonomous production operations agent.
- Unrestricted SQL or shell execution.
- A visual no-code agent builder comparable to commercial platforms.
- Complex multi-agent delegation for its own sake.
- Real production remediation or deployment actions.
- Every possible document format or connector.
- Fine-tuning, model hosting, or GPU infrastructure.

Features the spec wants but this plan cuts are listed with their cost in `ISSUE_BACKLOG.md`, "Cuts and what they cost".

## Open questions for the design issues

| Question | Why it matters | Resolved in |
|---|---|---|
| What is a "knowledge collection" (§3.2)? §7 has no collection entity. | The Playground and retrieval filters need a selectable scope. Proposed: a named document set within a tenant, stored as document metadata. | EAIP-005 |
| Role names and which persona gets which role | Stories gate upload, approval, and admin views by role. | EAIP-005 |

Decided already: chat returns one response, no streaming (recorded for the EAIP-003 ADR).
