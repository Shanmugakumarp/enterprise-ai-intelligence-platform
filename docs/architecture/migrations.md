# Migration plan

How the schema in [data-model.md](data-model.md) is created and changed. Tooling is decided in [ADR-0013](../adr/0013-database-migrations.md).

## Files

- Plain SQL in `db/migrations/`, named by dbmate as `YYYYMMDDHHMMSS_<description>.sql`, each with `-- migrate:up` and `-- migrate:down` sections.
- One migration per change, added in the same PR as the code that needs it.
- Development seed data lives in `db/seed/` as idempotent SQL (`INSERT … ON CONFLICT DO NOTHING`), applied after migrations locally and in CI only.
- Login users and passwords come from a provisioning script run with secrets from `.env` or Key Vault, never from migrations ([authorization.md](authorization.md#database-roles)).

## Order

Each issue adds its own migrations; the first set lands with EAIP-011.

| Issue | Migrations |
|---|---|
| EAIP-011 | `vector` extension; schemas `app` and `ops`; group roles `eaip_owner`, `eaip_api`, `eaip_ai`, `eaip_sql_reader`; `tenants`, `users`; `documents`, `document_versions`, `ingestion_jobs`, `document_chunks` (with nullable `embedding vector(1536)`); `conversations`, `messages`, `message_feedback`, `agent_runs`; `approvals`, `sandbox_actions`, `action_audit`, `idempotency_keys`; `evaluation_runs`, `evaluation_case_results`; grants on all of them |
| EAIP-027 | HNSW index on `document_chunks.embedding` |
| EAIP-032 | `document_chunks.content_tsv` generated column and GIN index |
| EAIP-039 | No dbmate migration; adds the checkpointer `.setup()` command to the migration step |
| EAIP-043 | `ops` tables and their indexes (seed data in `db/seed/`) |
| EAIP-044 | Forced row-level security policies on `ops` tables; `eaip_sql_reader` grants, `default_transaction_read_only`, and `statement_timeout` |
| EAIP-081 | Only if the real embedding model's dimension differs from 1536: change the column type and re-embed |

## Running

The migration step runs `dbmate up` as `eaip_owner`, then the checkpointer setup command (EAIP-039), before any service starts or any new revision goes live:

| Where | How |
|---|---|
| Local | One-shot `migrate` service in Docker Compose that the app services wait for (EAIP-010) |
| CI | Before integration tests, against a fresh database; also runs `dbmate down` then `up` on the latest migration to prove its down section works |
| Azure | First step of the deployment runbook (EAIP-076), from a machine or job with network access to the database |

Services never run migrations at startup and their roles cannot alter the schema.

## Rollback

- **Local:** `dbmate rollback` undoes the latest migration with its `-- migrate:down` section.
- **Deployed environments migrate forward only.** A bad migration is fixed by a new migration. Before each deployment, note the time for Azure point-in-time restore, which is the recovery path for data damage.
- **Breaking changes use expand and contract:** add the new column or table, deploy code that writes both, backfill, switch reads, and drop the old structure in a later release. No single deployment both changes code and removes what the previous code needs.
- **Destructive migrations** (`DROP`, data-rewriting `UPDATE`, type changes that can lose data) need explicit human approval in the PR before they run anywhere but locally (`AGENTS.md`).
- **Checkpoint tables** belong to `langgraph-checkpoint-postgres`; dbmate never touches them. Package upgrades follow the package's own migration notes ([ADR-0009](../adr/0009-langgraph-checkpointer.md)).
