# Local development and CI

How the stack runs on a developer machine (EAIP-010) and what the pipeline checks on every pull request (EAIP-015).

## Local topology

```mermaid
flowchart LR
    browser[Browser] -->|:4200| web[web: Angular dev server]
    browser -->|:3000| api[api: Node API]
    api -->|:8000 internal token| ai[ai: Python AI service]
    api --> pg[(postgres :5432)]
    api --> blob[(azurite :10000)]
    ai --> pg
    worker[worker: ingestion] --> pg
    worker --> blob
    migrate[migrate: dbmate up, then checkpointer setup, then seed] --> pg
```

| Service | Image or source | Port | Starts after |
|---|---|---|---|
| `postgres` | `pgvector/pgvector:0.8.7-pg17` ([ADR-0007](../adr/0007-vector-store.md)) | 5432 | — |
| `azurite` | `mcr.microsoft.com/azure-storage/azurite`, pinned tag | 10000 | — |
| `migrate` | One-shot: dbmate migrations, checkpointer setup, idempotent seed | — | `postgres` healthy |
| `ai` | `ai-service-python/` | 8000 | `migrate` completed |
| `worker` | `ai-service-python/` worker entry point | — | `migrate` completed |
| `api` | `backend-node/` | 3000 | `migrate` completed, `azurite` |
| `web` | `frontend-angular/` dev server | 4200 | `api` |

Defaults for local runs: `AUTH_MODE=dev`, fake model providers, `LANGSMITH_TRACING` unset. Ports and credentials come from `.env` (copied from `.env.example`).

## CI stages

All stages run on every pull request and on `main`; a failure blocks the merge once EAIP-015 adds the required status check.

| Stage | Steps | Needs |
|---|---|---|
| 1. Static | gitleaks; Spectral on `docs/api/`; every `evals/datasets/*.jsonl` line against `schemas/eval-case.schema.json`; per service: format check, lint, type check | Nothing running |
| 2. Unit | Per service, with fake models and LangSmith off | Nothing running |
| 3. Integration | PostgreSQL service container; `dbmate up`, then `down` and `up` of the latest migration; checkpointer setup; seed; integration and security tests; contract tests against `docs/api/` | Stage 1 |
| 4. Evaluation smoke | `make eval` on the dataset with fake models; checks the pipeline runs and the safety, isolation, and task-completion metrics pass; quality numbers are not reported. Added by EAIP-061 | Stage 3 |
| 5. Images | Build service images (from EAIP-073) | Stage 3 |

Installs are locked: `uv sync --locked`, `npm ci`. Real-model evaluation (EAIP-062) runs manually, never in CI.
