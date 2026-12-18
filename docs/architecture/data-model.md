# Data model

The PostgreSQL 17 schema ([ADR-0007](../adr/0007-vector-store.md)) refining `BUILD_SPEC.md` §7. Migrations that create it are planned in [migrations.md](migrations.md); who may read and write what is in [authorization.md](authorization.md).

## Conventions

- Primary keys are `uuid` with `DEFAULT gen_random_uuid()` (core PostgreSQL, no extension), except the two link tables with natural composite keys: `message_feedback` and `idempotency_keys`.
- Every tenant-scoped table has `tenant_id uuid NOT NULL REFERENCES app.tenants(id)` and an index whose first column is `tenant_id`.
- Child rows repeat `tenant_id` and reference their parent through a composite foreign key `(tenant_id, parent_id)`, so a row can never point at another tenant's parent. Every parent therefore also has `UNIQUE (tenant_id, id)`, which PostgreSQL requires for such a key.
- Timestamps are `timestamptz`. Record times (`created_at`, `updated_at`) default to `now()`; event times in seeded `ops` data (`deployed_at`, `started_at`, `ts`) come from the seed.
- Every status-like column is `text` with a `CHECK` listing exactly the values in the tables below; where the API exposes the column, the values match its enum in `docs/api/*.yaml`.

Three schemas:

| Schema | Contents | Created by |
|---|---|---|
| `app` | Application data | dbmate migrations |
| `ops` | Demo operational data read by the SQL tool | dbmate migrations |
| `public` | LangGraph checkpoint tables only | `langgraph-checkpoint-postgres` `.setup()` ([ADR-0009](../adr/0009-langgraph-checkpointer.md)) |

## Application schema (`app`)

```mermaid
erDiagram
    tenants ||--o{ users : has
    tenants ||--o{ documents : owns
    users ||--o{ documents : uploads
    documents ||--|{ document_versions : "has versions"
    document_versions ||--|| ingestion_jobs : "processed by"
    document_versions ||--o{ document_chunks : "split into"
    users ||--o{ conversations : starts
    conversations ||--o{ messages : contains
    messages ||--o{ message_feedback : "rated by"
    conversations ||--o{ agent_runs : "thread for"
    agent_runs ||--o| approvals : proposes
    approvals ||--o| sandbox_actions : "executes as"
    tenants ||--o{ action_audit : records
    tenants ||--o{ evaluation_runs : runs
    evaluation_runs ||--o{ evaluation_case_results : contains
    users ||--o{ idempotency_keys : sends
```

| Table | Key columns | Notes |
|---|---|---|
| `tenants` | `id`, `name` (unique), `status` (`active`, `suspended`) | Not tenant-scoped itself |
| `users` | `id`, `tenant_id`, `issuer`, `subject`, `display_name`, `roles text[]`, `status` (`active`, `disabled`) | Unique `(issuer, subject)`. `roles` is non-empty and a subset of `viewer, analyst, approver, admin` (CHECK), replacing §7's single `role` ([ADR-0005](../adr/0005-role-model.md)) |
| `documents` | `id`, `tenant_id`, `owner_id`, `name`, `media_type`, `size_bytes`, `checksum_sha256`, `collection`, `blob_key`, `current_version_id`, `searchable_version_id` | Unique `(tenant_id, checksum_sha256)` implements duplicate detection. `collection` defaults to `default` |
| `document_versions` | `id`, `tenant_id`, `document_id`, `version`, `parser_version` | Unique `(document_id, version)`. A version's ingestion status and error are its job's (`ingestion_jobs`), so they are stored once |
| `ingestion_jobs` | `id`, `tenant_id`, `document_version_id` (unique), `status` (`queued`, `processing`, `indexed`, `failed`), `error_code`, `attempts`, `max_attempts`, `next_attempt_at`, `lease_expires_at` | The queue and the source of `DocumentVersion.status` ([ADR-0014](../adr/0014-ingestion-job-queue.md)); index `(status, next_attempt_at)` for claiming |
| `document_chunks` | `id`, `tenant_id`, `document_id`, `document_version_id`, `chunk_index`, `content`, `content_hash`, `page_number`, `section`, `metadata jsonb`, `embedding vector(1536)`, `content_tsv tsvector` | Unique `(document_version_id, chunk_index)`. Index `(tenant_id, document_version_id)`; HNSW on `embedding` (EAIP-027); GIN on `content_tsv` (EAIP-032) |
| `conversations` | `id`, `tenant_id`, `user_id`, `title` | `id` is also the LangGraph thread ID, so §7's separate `thread_id` column is dropped. Index `(tenant_id, user_id, updated_at DESC)` |
| `messages` | `id`, `tenant_id`, `conversation_id`, `role` (`user`, `assistant`), `content`, `answer jsonb`, `run_id` | `answer` holds the §9.3 answer for assistant messages |
| `message_feedback` | `message_id`, `user_id`, `tenant_id`, `rating` (`helpful`, `not_helpful`), `comment` | Primary key `(message_id, user_id)` makes rating again an update |
| `agent_runs` | `id`, `tenant_id`, `conversation_id`, `actor_id`, `status`, `route`, `error_code`, `trace_id` | Run index; steps and state live in the checkpoint. `status` and `route` take the values of `RunStatus` and `Route` in [`schemas/common.schema.json`](../../schemas/common.schema.json) |
| `approvals` | `id`, `tenant_id`, `run_id` (unique), `action`, `target`, `parameters jsonb`, `payload_hash`, `status` (`pending`, `approved`, `rejected`), `requested_by`, `requested_at`, `decided_by`, `decided_at`, `comment` | `payload_hash` is SHA-256 hex of the RFC 8785 canonical JSON of `{action, target, parameters}`. Unique `run_id`: one proposal per run, so approval reconciliation (`docs/api/README.md`) creates at most one record. Index `(tenant_id, status, requested_at)` |
| `sandbox_actions` | `id`, `tenant_id`, `approval_id` (unique), `action`, `target`, `parameters jsonb`, `result jsonb`, `executed_by`, `executed_at` | Unique `approval_id` makes execution happen at most once |
| `action_audit` | `id`, `tenant_id`, `actor_id`, `action`, `target`, `result` (`succeeded`, `rejected`, `failed`), `details jsonb`, `correlation_id` | Append-only: the service roles have `INSERT` and `SELECT` only. Index `(tenant_id, created_at DESC)` |
| `idempotency_keys` | `tenant_id`, `actor_id`, `operation`, `key`, `request_hash`, `status` (`in_progress`, `completed`), `response_status`, `response_body jsonb`, `expires_at` | Primary key `(tenant_id, actor_id, operation, key)`; see `docs/api/README.md` "Idempotency". The Node API deletes expired rows on a timer (EAIP-018) |
| `evaluation_runs` | `id`, `tenant_id`, `started_by`, `dataset`, `dataset_version`, `dataset_size`, `configuration jsonb`, `status` (`queued`, `running`, `completed`, `failed`), `metrics jsonb`, `metrics_by_category jsonb`, `limitations text[]`, `completed_at` | `dataset_version` is the git commit of the dataset file; `dataset_size` is set when the run starts |
| `evaluation_case_results` | `id`, `tenant_id`, `evaluation_run_id`, `case_id`, `category`, `passed`, `scores jsonb`, `failure_reason` | One row per case per run |

### Collections

A collection is a named set of documents within a tenant: the `documents.collection` label, set at upload and defaulting to `default`. Retrieval and the Playground filter on it; it is not a separate table because it carries no data of its own.

### Content kept out of the database

Original files stay in Blob Storage ([ADR-0008](../adr/0008-object-storage.md)); only `blob_key` is stored. Secrets and tokens are never stored.

## Operational schema (`ops`)

Seeded demo data for the AI Data Analyst and Incident Copilot (EAIP-043), read only through the SQL tool's read-only role with row-level security ([ADR-0020](../adr/0020-row-level-security-scope.md)).

```mermaid
erDiagram
    services ||--o{ deployments : has
    services ||--o{ incidents : has
    services ||--o{ service_metrics : emits
```

| Table | Key columns | Notes |
|---|---|---|
| `services` | `id`, `tenant_id`, `name` | Unique `(tenant_id, name)` |
| `deployments` | `id`, `tenant_id`, `service_id`, `version`, `deployed_at`, `deployed_by` | Index `(tenant_id, service_id, deployed_at DESC)` |
| `incidents` | `id`, `tenant_id`, `service_id`, `title`, `severity` (`sev1`–`sev4`), `status` (`open`, `mitigated`, `resolved`), `started_at`, `resolved_at` | Index `(tenant_id, service_id, started_at DESC)` |
| `service_metrics` | `id`, `tenant_id`, `service_id`, `metric`, `ts`, `value double precision` | Index `(tenant_id, service_id, metric, ts)` |

`deployed_by` is free text (a name in the demo data), not a user reference, because operational data comes from outside the application.

## Which service writes what

Both services share one schema history ([ADR-0013](../adr/0013-database-migrations.md)). Writes are split so each table, or each column set within a table, has one writer; the exception is append-only `action_audit`, where each service inserts its own events:

| Writer | Tables |
|---|---|
| Node API | `documents` (insert; `current_version_id` on reindex), `document_versions`, `ingestion_jobs` (insert), `conversations`, `message_feedback`, `approvals`, `idempotency_keys` (including deleting expired rows), `evaluation_runs` (insert), `action_audit` (approval decisions) |
| AI service and worker | `documents.searchable_version_id` (switched when a new version is indexed, EAIP-027), `ingestion_jobs` (claim, status), `document_chunks`, `messages`, `agent_runs`, `sandbox_actions`, `evaluation_runs` (status, results), `evaluation_case_results`, `action_audit` (SQL tool and sandbox executions), checkpoint tables |
| Seed and provisioning scripts only | `tenants`, `users`, `ops.*` ([migrations.md](migrations.md#files)); read-only to both services at runtime, and `ops.*` readable only by the SQL tool |
