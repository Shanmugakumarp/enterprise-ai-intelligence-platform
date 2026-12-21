# Architecture decision records

One file per decision, numbered in order. A decision changes only through a new ADR that supersedes the old one; the old one stays, with its status set to `Superseded by ADR-NNNN`. The one exception is ADR-0017, a register of release limitations that is updated in place as limitations are added or lifted.

Format: title, status, date, the `BUILD_SPEC.md` §19 row or backlog item it settles, then **Context**, **Decision**, **Consequences**.

| ADR | Decision | Status | Settles |
|---|---|---|---|
| [0001](0001-node-runtime-and-framework.md) | Node.js 26 LTS with NestJS | Accepted | §19 Node.js framework |
| [0002](0002-python-version.md) | Python 3.13 | Accepted | §19 Python version |
| [0003](0003-python-package-manager.md) | uv with a committed lock file | Accepted | §19 Python package manager |
| [0004](0004-identity-oidc-with-dev-issuer.md) | OIDC token validation with a development issuer | Accepted | §19 Identity provider |
| [0005](0005-role-model.md) | Four tenant-scoped roles: viewer, analyst, approver, admin | Accepted | Role model |
| [0006](0006-model-providers.md) | Provider interfaces with deterministic fakes until real model access | Accepted | §19 Model endpoint |
| [0007](0007-vector-store.md) | PostgreSQL 17 with pgvector 0.8.7 | Accepted | §19 Vector store |
| [0008](0008-object-storage.md) | Private Azure Blob container; Azurite locally | Accepted | §19 Object storage |
| [0009](0009-langgraph-checkpointer.md) | `langgraph-checkpoint-postgres` | Accepted | §19 Checkpointer |
| [0010](0010-langsmith-optional.md) | LangSmith off by default, enabled per environment with redaction | Accepted | §19 LangSmith |
| [0011](0011-deployment-target.md) | Azure Container Apps, deployed manually with `az` | Accepted | §19 Deployment |
| [0012](0012-evaluation-baseline.md) | 30 curated evaluation cases | Accepted | §19 Evaluation baseline |
| [0013](0013-database-migrations.md) | Standalone dbmate migrations owned by neither service | Accepted | Migration ownership |
| [0014](0014-ingestion-job-queue.md) | Ingestion queue in PostgreSQL with `FOR UPDATE SKIP LOCKED` | Accepted | Ingestion job mechanism |
| [0015](0015-chat-request-response.md) | Chat returns one response; no streaming | Accepted | Chat streaming |
| [0016](0016-reranker.md) | Reranker interface with a fake; open-source cross-encoder candidate | Accepted | Reranker provider |
| [0017](0017-release-limitations.md) | First-release limitations and the claims they rule out | Accepted (living register) | Limitations |
| [0018](0018-node-backend-modules.md) | Node backend modules beyond and instead of §6's list | Accepted | Node module layout |
| [0019](0019-internal-service-token.md) | Signed per-call token from the Node API to the AI service | Accepted | Service-to-service authentication |
| [0020](0020-row-level-security-scope.md) | Row-level security only where the SQL is model-generated | Accepted | Row-level security |
| [0021](0021-node-request-validation.md) | Node request validation with Zod through Standard Schema | Accepted | Node validation mechanism (amends 0001) |
