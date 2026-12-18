# ADR-0013: Standalone dbmate migrations owned by neither service

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** migration ownership (backlog decision)

## Context

The spec places `migrations/` inside the Python service (§6), but the Node backend owns users, conversations, and approvals while the Python service owns documents, chunks, and jobs. Giving one service's ORM or migration tool the whole schema couples the other service to it. The developer prefers open-source tools that need no extra managed service.

## Decision

- Schema changes are plain SQL files in **`db/migrations/`** at the repository root, applied by **dbmate** (MIT license, single binary, 2.39.0 at the time of writing; Docker image `ghcr.io/amacneil/dbmate`).
- Neither service runs migrations at startup. Migrations run as a separate step:
  - Docker Compose: a one-shot `migrate` service the application services wait for.
  - CI: before integration tests.
  - Azure: before new revisions go live (ADR-0011).
- The same step then runs the LangGraph checkpointer `.setup()` (ADR-0009).
- Every migration has a `-- migrate:down` section for local use; deployed environments only migrate forward.
- Seed data for development lives apart from migrations and is idempotent.

## Consequences

- One schema history for both services, reviewable as SQL.
- Services cannot rely on ORM auto-migration; their data-access code must match the SQL.
- `db/migrations/` replaces the spec's `ai-service-python/migrations/`.
