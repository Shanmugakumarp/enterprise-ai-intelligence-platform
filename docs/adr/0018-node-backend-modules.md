# ADR-0018: Node backend modules beyond and instead of §6's list

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** Node module layout (deviation from `BUILD_SPEC.md` §6)

## Context

§6 lists the Node backend folders `app`, `auth`, `tenants`, `users`, `documents`, `conversations`, `approvals`, `data-sources`, `ai-gateway`, `audit`, `shared`. The endpoints the product needs (EAIP-004) include agent runs, Playground search, evaluation summaries, and admin views, which have no folder in that list. The only operational data source is the seeded demo schema, read by the Python SQL tool (ADR-0007, EAIP-044); there are no user-managed data sources.

## Decision

- Keep the §6 modules except `data-sources`.
- Add `agents` (agent runs), `retrieval` (Playground search), `evaluations` (evaluation summaries), `admin` (audit history and pending approvals), and `storage` (Blob adapter, ADR-0008).
- The resulting layout is drawn in `docs/architecture/components.md`.

## Consequences

- Every Node endpoint has an owning module; none is parked in `shared`.
- Registering or configuring data sources needs a new module and ADR if it is ever added.
