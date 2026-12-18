# Enterprise AI Intelligence Platform — Implementation Issue Backlog

Source: `BUILD_SPEC.md` (§3 modules, §8 APIs, §12 security, §13 tests, §14 weekly plan, §15 milestones, §17.4 design package).

## Conventions

- **One issue = one PR.** Every issue inherits the §16 Definition of Done (validated I/O, tenant scope, failure/timeout handling, tests, lint/type checks, docs, no secrets, exact commands reported, human review). Acceptance criteria below are issue-specific additions.
- **ID:** `EAIP-NNN`; dependency order is the numbering order unless `Depends` says otherwise. EAIP-051 was merged into EAIP-050 and is not created.
- **Priority:** `P0` = required by the §16 portfolio acceptance checklist; `P1` = spec MVP feature; `P2` = spec marks optional. `blocked` = waits on an external prerequisite (identity provider or model access).
- **Estimate:** focused human hours (agent supervision, review, testing) — not agent wall time.
- **Labels:** `area:{design,frontend,node,python,data,eval,security,infra,docs}` + priority + `blocked` / `cut` where applicable.
- **Milestones:** M0 Design package (§17.4, added — spec requires it before implementation), M1–M5 per §15, `Deferred` for cut and externally blocked work that is not scheduled.
- **Open-source preference:** where the spec leaves a choice, pick an open-source component that needs no extra managed service (dbmate for migrations, Postgres `FOR UPDATE SKIP LOCKED` for the ingestion queue, sqlglot for SQL validation, pypdf/python-docx for parsing).

## Budget after cuts

| Milestone | Issues | Estimate |
|---|---:|---:|
| M0 Design package | 6 | 8.5h |
| M1 Foundation | 10 | 15.5h |
| M2 Knowledge & RAG | 19 | 35.5h |
| M3 Agents & operational data | 14 | 31h |
| M4 Evaluation & observability | 11 | 19h |
| M5 Security & release | 12 | 19.5h |
| **Scheduled total** | **72** | **129h** |
| Deferred (cut / blocked, not scheduled) | 8 | 13.5h |

Schedule at 10h/week, dependency-ordered (h): W1 10 · W2 9 · W3 9 · W4 8.5 · W5 9.5 · W6 9 · W7 10 · W8 9.5 · W9 10 · W10 9.5 · W11 9.5 · W12 9.5 · W13 10 · W14 6. **14 weeks**, not 8: the cuts below remove 13.5h, which still leaves 129h of P0 work against the 80h baseline. Reaching 80h would require dropping whole §16 checklist items (e.g., all of M3 agents or all of M5 security).

## Recorded decisions

| Decision | Choice | Affects |
|---|---|---|
| Scope | Apply the cut set below; schedule 14 weeks | all |
| Migration ownership | Neither service: standalone `db/migrations/` run by **dbmate** (MIT, plain SQL, single binary) in Compose, CI, and deploy | 003, 005, 010, 011, 015, 076 |
| Identity provider | None available. OIDC-compatible JWT validation with a local **dev issuer**; real login only in local development | 012, 013, 076, 080 |
| Model access | None available. Deterministic **fake** chat/embedding/reranker providers for all development; real adapters written but unverified | 026, 029, 034, 058, 062, 081 |
| GitHub | Public repo [Shanmugakumarp/enterprise-ai-intelligence-platform](https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform) in the personal account; 80 issues, 7 milestones (M0–M5, Deferred). Issue `#N` = EAIP-N up to 050; from EAIP-052 on, `#N` = EAIP-(N+1) because 051 was merged. Titles carry the EAIP ID. | 001 |

## Cuts and what they cost

| Cut | Saves | Cost against the spec |
|---|---:|---|
| EAIP-035 query rewriting (P2) | 1h | §9.2 advanced option missing; hybrid + rerank still satisfy "at least one advanced retrieval configuration" (§2.1). |
| EAIP-053 MongoDB adapter (P2) | 2.5h | None against MVP; §3.5 marks it optional. Resume/demo cannot claim MongoDB. |
| EAIP-052 Data Analyst UI (P1) | 1.5h | §3.5 module has no dedicated screen; data questions are reachable only through chat/Agent Studio. |
| EAIP-064 save Playground query as eval case (P1) | 1h | §3.2 MVP bullet "save test cases into an evaluation dataset" not met; cases are added by PR only. |
| EAIP-077 monitoring (P1) | 1h | §14 Week 8 "application monitoring" not met; no App Insights/OpenTelemetry. Readiness probes move into EAIP-076. |
| Eval set 50 → 30 (EAIP-057) | 1h | **§16 checklist item "At least 50 evaluation cases" not met**; §3.7 minimum dataset not met. Fewer cases per category → wider uncertainty in reported metrics. |
| EAIP-051 merged into EAIP-050 | 1h | Approvals have no standalone page; pending approvals shown inside the Agent Studio run view and the Admin list. |
| EAIP-065 Admin reduced to audit + pending approvals | 1.5h | §3.8 dependency-health, ingestion/conversation status, latency/error/token metadata, and trace-link views not built (data still logged; health endpoints still exist). |
| EAIP-074 Bicep + EAIP-075 deploy pipeline → manual az CLI deploy (EAIP-076 +0.5h) | 4.5h | §2.1 "Azure deployment pipeline" and §14 Week 8 "Azure DevOps build/test/deploy pipeline" not met (CI remains). No IaC: environment is not reproducible from code; resume cannot claim CD/IaC. |

**Constraint costs (not time savings):**

| Constraint | Cost |
|---|---|
| No identity provider | §12.1 "authenticate users through the selected identity provider" not met. The Azure deployment has no real login: EAIP-076 deploys with the dev issuer behind a Container Apps ingress IP allowlist, so access control is network-level only. Tenant/role enforcement is still exercised via dev tokens. EAIP-080 (deferred, blocked) restores it. |
| No model access | Answers, routing, and investigations run on deterministic fakes, so the demo shows canned model output. Retrieval metrics are meaningless with fake embeddings, and the LLM judge cannot run. **§16 checklist item "Evaluation results report actual metrics" is blocked** (EAIP-062), and therefore so is the demo/resume issue (EAIP-079). LangSmith traces still work but show fake model calls. EAIP-081 is the unblocking issue. |

## Critical path

```mermaid
flowchart LR
    M0[M0 Design + ADRs] --> M1[M1 Scaffolds, dbmate schema, dev auth, CI]
    M1 --> ING[Upload + Blob + parsers + worker]
    ING --> EMB[Embeddings + pgvector + retriever]
    EMB --> RAG[RAG answer + citations]
    RAG --> ADV[Keyword, hybrid, rerank, playground]
    RAG --> LG[LangGraph state, router, checkpoints]
    LG --> SQL[Read-only SQL adapter + validation]
    SQL --> INV[Investigation + approval interrupt + sandbox]
    ADV --> EVAL[Eval dataset + evaluators]
    INV --> EVAL
    MODEL[[EAIP-081 real model access]] -.blocks.-> REPORT[EAIP-062 experiment report]
    EVAL --> REPORT
    INV --> SEC[Security test suites + hardening]
    SEC --> REL[Docker, manual Azure deploy, docs]
    REPORT --> DEMO[EAIP-079 demo + resume]
    REL --> DEMO
```

---

## Issue index

| ID | Title | MS | Wk | Pri | Area | Est | Depends |
|---|---|---|---|---|---|---:|---|
| EAIP-001 | Create repository, PR conventions, and agent instructions | M0 | 1 | P0 | docs | 1.5 | — |
| EAIP-002 | Product requirements and user stories | M0 | 1 | P0 | design | 1 | 001 |
| EAIP-003 | Architecture diagrams and ADRs | M0 | 1 | P0 | design | 2 | 002 |
| EAIP-004 | API contracts and service-to-service auth design | M0 | 1 | P0 | design | 1.5 | 003 |
| EAIP-005 | Data model, dbmate migration plan, identity/tenant/authorization design | M0 | 1 | P0 | design | 1.5 | 003 |
| EAIP-006 | RAG, LangGraph, tool-policy, tracing, and evaluation design | M0 | 1 | P0 | design | 1 | 004, 005 |
| EAIP-007 | Scaffold Python FastAPI AI service | M1 | 1 | P0 | python | 1.5 | 003 |
| EAIP-008 | Scaffold Node.js application backend | M1 | 2 | P0 | node | 1.5 | 003 |
| EAIP-009 | Scaffold Angular frontend shell | M1 | 2 | P0 | frontend | 1.5 | 003 |
| EAIP-010 | Docker Compose local stack and Makefile | M1 | 2 | P0 | infra | 1 | 007, 008, 009 |
| EAIP-011 | Initial schema and dbmate migrations | M1 | 2 | P0 | data | 2 | 005, 010 |
| EAIP-012 | Node identity and tenant context (OIDC-compatible, dev issuer) | M1 | 2 | P0 | node | 2 | 008, 011 |
| EAIP-013 | Angular dev-mode login | M1 | 2 | P0 | frontend | 1 | 009, 012 |
| EAIP-014 | Node→Python internal auth and AI gateway client | M1 | 3 | P0 | node, python | 2 | 004, 007, 012 |
| EAIP-015 | Azure DevOps CI pipeline (build/test/lint/secret scan) | M1 | 3 | P0 | infra | 2 | 007, 008, 009 |
| EAIP-016 | Walking skeleton: Angular → Node → Python health path | M1 | 3 | P0 | frontend, node | 1 | 013, 014 |
| EAIP-017 | Blob storage adapters (Azure + local) | M2 | 3 | P0 | node, python | 1.5 | 010 |
| EAIP-018 | Document upload API with checksum, versioning, ingestion job | M2 | 3 | P0 | node | 2.5 | 011, 012, 017 |
| EAIP-019 | Document list, detail, and reindex APIs | M2 | 4 | P0 | node | 1.5 | 018 |
| EAIP-020 | Knowledge Management UI | M2 | 4 | P0 | frontend | 2 | 013, 019 |
| EAIP-021 | Parser framework, TXT/Markdown parsers, normalization | M2 | 4 | P0 | python | 1.5 | 007 |
| EAIP-022 | PDF and DOCX parsers | M2 | 4 | P0 | python | 2 | 021 |
| EAIP-023 | Configurable chunking with metadata retention | M2 | 4 | P0 | python | 1.5 | 021 |
| EAIP-024 | Ingestion worker with durable, retryable job states | M2 | 5 | P0 | python | 3 | 014, 017, 022, 023 |
| EAIP-025 | Demo knowledge corpus (two tenants + adversarial docs) | M2 | 5 | P0 | data | 1.5 | 002 |
| EAIP-026 | Embedding provider abstraction | M2 | 5 | P0 | python | 1.5 | 007 |
| EAIP-027 | Persist embeddings in pgvector | M2 | 5 | P0 | python | 1.5 | 024, 026 |
| EAIP-028 | Retriever interface and tenant-filtered vector search | M2 | 5 | P0 | python | 2 | 027 |
| EAIP-029 | Chat model abstraction and structured RAG answer | M2 | 6 | P0 | python | 2.5 | 028 |
| EAIP-030 | Citation validation and insufficient-evidence behavior | M2 | 6 | P0 | python | 2 | 029 |
| EAIP-031 | Single-turn Q&A through Node with citation rendering | M2 | 6 | P0 | node, frontend | 1.5 | 030 |
| EAIP-032 | PostgreSQL full-text keyword retriever | M2 | 6 | P0 | python | 1.5 | 028 |
| EAIP-033 | Hybrid retrieval with reciprocal rank fusion | M2 | 6 | P0 | python | 1.5 | 032 |
| EAIP-034 | Reranker adapter | M2 | 7 | P0 | python | 1.5 | 033 |
| EAIP-035 | Optional query rewriting step | Deferred | — | P2 | python | 1 | 029 |
| EAIP-036 | RAG Playground API and UI | M2 | 7 | P0 | node, frontend | 3 | 034 |
| EAIP-037 | LangGraph typed state, graph skeleton, intent router | M3 | 7 | P0 | python | 2.5 | 030 |
| EAIP-038 | RAG node | M3 | 8 | P0 | python | 1 | 037 |
| EAIP-039 | Postgres checkpointer and conversation persistence | M3 | 8 | P0 | python | 2.5 | 038 |
| EAIP-040 | Conversation and feedback APIs in Node | M3 | 8 | P0 | node | 2 | 039 |
| EAIP-041 | Enterprise AI Chat UI | M3 | 8 | P0 | frontend | 2.5 | 040 |
| EAIP-042 | Tool registry and bounded tool contract | M3 | 9 | P0 | python | 2 | 037 |
| EAIP-043 | Demo operational schema and seed scenario | M3 | 9 | P0 | data | 1.5 | 011, 025 |
| EAIP-044 | Read-only SQL principal and allowlisted adapter | M3 | 9 | P0 | python, data | 2 | 042, 043 |
| EAIP-045 | SQL validation, execution limits, and audit | M3 | 9 | P0 | python, security | 2.5 | 044 |
| EAIP-046 | Data-query node (AI Data Analyst) | M3 | 9 | P0 | python | 2 | 045 |
| EAIP-047 | Investigation node and structured evidence synthesis | M3 | 10 | P0 | python | 3 | 038, 046 |
| EAIP-048 | Action proposal, approval interrupt, and approvals API | M3 | 10 | P0 | python, node | 3 | 039, 047 |
| EAIP-049 | Sandbox action executor and audit trail | M3 | 10 | P0 | python | 1.5 | 048 |
| EAIP-050 | Agent run APIs and combined Agent Studio / Incident Copilot / Approvals UI | M3 | 11 | P0 | node, frontend | 3 | 048 |
| EAIP-052 | AI Data Analyst UI | Deferred | — | P1 | frontend | 1.5 | 046, 050 |
| EAIP-053 | Optional MongoDB read-only adapter | Deferred | — | P2 | python | 2.5 | 042 |
| EAIP-054 | LangSmith tracing with redaction | M4 | 10 | P0 | python | 2 | 038 |
| EAIP-055 | Evaluation dataset schema and labeled retrieval subset | M4 | 7 | P0 | eval | 1 | 025 |
| EAIP-056 | Retrieval evaluators and baseline vs hybrid comparison | M4 | 7 | P0 | eval | 2 | 034, 055 |
| EAIP-057 | Curate 30 evaluation cases | M4 | 11 | P0 | eval | 2 | 047, 055 |
| EAIP-058 | Answer correctness and groundedness evaluators | M4 | 11 | P0 | eval | 2 | 055 |
| EAIP-059 | Citation evaluator | M4 | 11 | P0 | eval | 1 | 055 |
| EAIP-060 | Agent routing and tool-selection evaluator | M4 | 11 | P0 | eval | 1.5 | 047, 055 |
| EAIP-061 | Evaluation runner and LangSmith experiments | M4 | 12 | P0 | eval, python | 2 | 054, 056, 058, 059, 060 |
| EAIP-062 | Run and compare RAG experiments; publish report | M4 | 12 | P0 · blocked | eval | 2 | 057, 061, 081 |
| EAIP-063 | Evaluation Studio UI | M4 | 12 | P0 | node, frontend | 2 | 061 |
| EAIP-064 | Save Playground query as evaluation case draft | Deferred | — | P1 | node, frontend | 1 | 036, 055 |
| EAIP-065 | Admin views: audit history and pending approvals | M5 | 12 | P0 | node, frontend | 1.5 | 048, 054 |
| EAIP-066 | Tenant isolation test suite | M5 | 12 | P0 | security | 2 | 040, 045, 048 |
| EAIP-067 | Prompt-injection test suite | M5 | 13 | P0 | security | 2 | 025, 047 |
| EAIP-068 | SQL abuse test suite | M5 | 13 | P0 | security | 1 | 045 |
| EAIP-069 | Approval tampering and unauthorized execution tests | M5 | 13 | P0 | security | 1 | 049 |
| EAIP-070 | File upload hardening and limits | M5 | 13 | P0 | security, node | 1.5 | 018 |
| EAIP-071 | Secret-leakage checks for logs and traces | M5 | 13 | P0 | security | 1 | 054 |
| EAIP-072 | Timeouts, bounded retries, and error mapping | M5 | 13 | P0 | python, node | 2 | 047 |
| EAIP-073 | Production Docker images | M5 | 13 | P0 | infra | 1.5 | 016 |
| EAIP-074 | Azure infrastructure as code (Bicep) | Deferred | — | P0 | infra | 3 | 073 |
| EAIP-075 | Azure DevOps deployment pipeline | Deferred | — | P0 | infra | 2 | 015, 074 |
| EAIP-076 | Manual Azure deployment (az CLI runbook) and end-to-end smoke | M5 | 14 | P0 | infra | 2.5 | 073 |
| EAIP-077 | Application monitoring and readiness probes | Deferred | — | P1 | infra | 1 | 076 |
| EAIP-078 | README, architecture docs, and runbooks | M5 | 14 | P0 | docs | 2 | 076 |
| EAIP-079 | Demo recording, interview notes, resume entry | M5 | 14 | P0 | docs | 1.5 | 062, 078 |
| EAIP-080 | Bind a production OIDC identity provider | Deferred | — | P0 · blocked | node, frontend | 1.5 | 012, 013, 076 |
| EAIP-081 | Provision real model access and verify provider adapters | M4 | 8 | P0 · blocked | python | 1.5 | 026, 029, 034 |

---

## M0 — Design package (§17.4)

Output lives under `docs/`. No application code. Review gate: human approves the package before EAIP-007.

### EAIP-001 — Create repository, PR conventions, and agent instructions
**Scope:** Repo `enterprise-ai-intelligence-platform` in the personal GitHub account; `BUILD_SPEC.md` (this spec), `AGENTS.md` from §17.2–17.3, `README.md` stub, `.gitignore`, `.env.example`, PR template embedding the §16 DoD checklist, issue template (scope / acceptance / depends). Repo, labels, milestones, and backlog issues are created up front from this file.
**Acceptance:**
- `main` requires PR + 1 approving review where the plan allows it (GitHub Free: branch protection/rulesets on private personal repos are unavailable — make the repo public or record the gap); status checks added once EAIP-015 lands.
- `.gitignore` excludes `.env*` except `.env.example`; gitleaks pre-commit or CI rule documented.
- `BUILD_SPEC.md`, `AGENTS.md`, and this backlog committed on `main`.

### EAIP-002 — Product requirements and user stories
**Scope:** `docs/product/`: user stories for the 8 modules (§3), each mapped to MVP features and the §16 portfolio checklist; primary scenario (§1.3) as a step-by-step acceptance script; non-goals (§2.2).
**Acceptance:** Every §3 MVP bullet traces to ≥1 story; the §1.3 scenario lists observable outputs per step.

### EAIP-003 — Architecture diagrams and ADRs
**Scope:** Context/container/component diagrams in `docs/architecture/`. ADRs in `docs/adr/` for every §19 row plus decisions the spec leaves open:
- Node framework; Python version; `uv`; model providers (fakes now, real endpoint/embedding dimension pending EAIP-081); pgvector; Blob; LangGraph checkpointer package; LangSmith-by-environment; Azure Container Apps; eval baseline (30 cases).
- **Recorded decisions:** migrations owned by neither service — standalone `db/migrations/` with dbmate; ingestion queue = Postgres `FOR UPDATE SKIP LOCKED` (no extra service); identity = OIDC-compatible validation with dev issuer, no IdP yet; chat request/response (no streaming); open-source reranker candidate (e.g., cross-encoder) behind the adapter; role model.
- **Limitations ADR:** every cut and constraint cost from the "Cuts and what they cost" table, so README/resume claims stay honest.
**Acceptance:** Each ADR has status, context, decision, consequences; Azure PostgreSQL `vector` extension availability confirmed or listed as open risk.

### EAIP-004 — API contracts and service-to-service auth design
**Scope:** OpenAPI drafts for §8.1 and §8.2 plus endpoints the spec's flows need but omit: `GET /api/v1/conversations`, `POST /api/v1/messages/{id}/feedback`, `POST /api/v1/retrieval/search` (playground), `POST /api/v1/agents/runs`, `GET /api/v1/agents/runs/{id}`, `GET /api/v1/admin/*`. Error object with `correlation_id`; pagination; `Idempotency-Key` semantics; size/time limits. Internal auth: Node-minted short-lived signed token (audience = AI service) carrying `tenant_id`, `actor_id`, `roles`, `correlation_id`; managed-identity variant for Azure.
**Acceptance:** Contracts lint clean (e.g., Spectral); §8.3 rules each mapped to a mechanism; tenant/actor never sourced from request bodies.

### EAIP-005 — Data model, dbmate migration plan, identity/tenant/authorization design
**Scope:** ERD for §7 tables plus additions: `message_feedback`, `services/incidents/deployments/service_metrics` (demo ops), `sandbox_actions`. UUID PKs, `tenant_id` on every tenant-scoped row, indexes, RLS decision (§12.1). Role matrix (proposed: `viewer`, `analyst`, `approver`, `admin`) × endpoint/tool. Migration plan: dbmate SQL files in `db/migrations/`, forward-only in deployed environments, `-- migrate:down` kept for local; LangGraph checkpointer tables stay managed by its own setup (§7.1). Identity: claim mapping that works for the dev issuer now and any OIDC IdP later.
**Acceptance:** Every §8 endpoint and §10 tool has a role + tenant rule; migration order and rollback approach documented.

### EAIP-006 — RAG, LangGraph, tool-policy, tracing, and evaluation design
**Scope:** Ingestion states and idempotency keys (§9.1); chunk metadata (§7.2); retrieval strategy matrix (§9.2); answer contract JSON Schema (§9.3); graph state, nodes, edges (§10.1–10.2); tool policy template (§10.3); approval payload hashing (canonical JSON → SHA-256); tracing fields + redaction list (§11.1); dataset schema and category quotas (§11.2); metrics (§11.3); local dev topology and CI stages.
**Acceptance:** Answer contract and dataset schema committed as JSON Schema files reused by later issues.

## M1 — Foundation (Weeks 1–3)

### EAIP-007 — Scaffold Python FastAPI AI service
**Scope:** `ai-service-python/` per §6 layout; `uv` + lockfile; ruff, mypy (strict on `app/`), pytest; `pydantic-settings` config; JSON logging with correlation ID; error handler emitting the contract error object; `GET /health/live`, `GET /health/ready` (DB check).
**Acceptance:** `uv run pytest`, `ruff check`, `mypy` pass; `/health/ready` returns 503 when Postgres is down.

### EAIP-008 — Scaffold Node.js application backend
**Scope:** `backend-node/` per §6 using the ADR framework; config validation at startup; correlation-ID middleware; error mapping; request body size limit; `GET /api/v1/health`.
**Acceptance:** lint, typecheck, tests pass; invalid config fails startup with a named variable, no secret values printed.

### EAIP-009 — Scaffold Angular frontend shell
**Scope:** `frontend-angular/` with lazy routes for dashboard, knowledge, rag-playground, ai-chat, agent-studio, data-analyst, incident-copilot, evaluation-studio, observability, admin; `core/` HTTP interceptor (correlation ID, error toast); runtime config (API base URL only).
**Acceptance:** `ng build`, lint, unit tests pass; no credentials in bundle.

### EAIP-010 — Docker Compose local stack and Makefile
**Scope:** `compose.yaml`: pinned `pgvector/pgvector` Postgres, Azurite, a one-shot `dbmate` migrate service that the app services depend on, three services. Makefile targets `up`, `down`, `migrate`, `test`, `lint`, `eval`.
**Acceptance:** `make up` from clean checkout migrates and reaches healthy state for all services; `.env.example` covers every required variable.

### EAIP-011 — Initial schema and dbmate migrations
**Scope:** dbmate migrations in `db/migrations/` for the `app` schema in `docs/architecture/data-model.md` (`tenants`, `users`, `documents`, `document_versions`, `document_chunks` (`vector(1536)`), `ingestion_jobs`, `conversations`, `messages`, `message_feedback`, `agent_runs`, `approvals`, `sandbox_actions`, `action_audit`, `idempotency_keys`, `evaluation_runs`, `evaluation_case_results`), the `vector` extension, schemas, group roles, and grants (`docs/architecture/migrations.md`); separate dev seed with two tenants and users per role.
**Acceptance:** `dbmate up` on empty DB in CI integration job; `dbmate down`/`up` round-trip locally; tenant FK + index on every tenant-scoped table; seed is idempotent; neither service runs migrations at startup.

### EAIP-012 — Node identity and tenant context (OIDC-compatible, dev issuer)
**Scope:** Standard OIDC JWT validation (issuer, audience, signature via JWKS, expiry) configured by env; a dev issuer inside Node (`AUTH_MODE=dev`) that signs tokens for seeded users with a local key and serves its JWKS, so the same validation path runs in dev and later with a real IdP (EAIP-080). Map `identity_subject` → user, tenant, role from DB; role guard. Dev issuer refuses to start unless `NODE_ENV=development` or `AUTH_DEV_ALLOW_REMOTE=true` is set explicitly (used only by EAIP-076, logged as a warning).
**Acceptance:** Tests: missing/expired/wrong-audience/bad-signature token → 401; unknown subject → 403; `tenant_id` in body/query is ignored; dev issuer refuses to start in production config without the explicit flag.

### EAIP-013 — Angular dev-mode login
**Scope:** Login page listing seeded dev users (calls the dev issuer), route guard, token interceptor scoped to the Node API origin. Auth service behind an interface so an OIDC client can replace it in EAIP-080.
**Acceptance:** Unauthenticated navigation redirects to login; tokens never attached to third-party origins (test); switching user switches tenant-visible data.

### EAIP-014 — Node→Python internal auth and AI gateway client
**Scope:** Node `ai-gateway` client mints the EAIP-004 internal token per request; Python dependency verifies it and yields `TrustedContext(tenant_id, actor_id, roles, correlation_id)`; Python rejects any body-supplied tenant.
**Acceptance:** Tests: missing, expired (>TTL), wrong audience, bad signature → 401; contract test runs Node client against Python app; correlation ID propagates to Python logs.

### EAIP-015 — Azure DevOps CI pipeline
**Scope:** `.azure-pipelines/build.yml`, `test.yml`: per-service lint, format check, typecheck, unit tests; integration stage with Postgres/pgvector service container and `dbmate up`; locked installs (`uv sync --locked`, `npm ci`); gitleaks secret scan. All tests run on fake models with LangSmith disabled.
**Acceptance:** Pipeline green on `main`; PR validation required by branch policy; a committed fake secret fails the scan (verified on a throwaway branch).

### EAIP-016 — Walking skeleton
**Scope:** Dashboard shows aggregated health: Angular → `GET /api/v1/health` → Python `/health/ready` with internal token. Request path documented in `docs/architecture/request-flow.md`.
**Acceptance:** Week 1 deliverable met: all services start locally, health works end-to-end, one correlation ID visible in Node and Python logs.

## M2 — Knowledge and RAG (Weeks 3–7)

### EAIP-017 — Blob storage adapters (Azure + local)
**Scope:** Node write adapter and Python read adapter behind `StorageAdapter` interfaces; Azure implementation (managed identity in Azure, connection string only for Azurite); local/fake for tests; private container; blob key = `{tenant_id}/{document_id}/{version_id}`.
**Acceptance:** Integration test against Azurite; blob keys/URLs never appear in API responses.

### EAIP-018 — Document upload API
**Scope:** `POST /api/v1/documents` (multipart): extension + MIME + size validation from config; SHA-256 checksum; tenant-scoped dedup; transactional `documents` + `document_versions` + `ingestion_jobs` (`queued`) (the worker picks the job up from the table, ADR-0014; no internal enqueue call); `Idempotency-Key` support (shared middleware per `docs/api/README.md`, plus a timer deleting expired keys); orphan-blob cleanup on DB failure.
**Acceptance:** Duplicate content in same tenant returns existing document; same content in another tenant creates a new one; unsupported type → 415, oversize → 413; retry with same idempotency key creates one job.

### EAIP-019 — Document list, detail, and reindex APIs
**Scope:** `GET /api/v1/documents` (paginated), `GET /api/v1/documents/{id}`, `POST /api/v1/documents/{id}/reindex` (new version + job; role-gated).
**Acceptance:** Other tenant's document id → 404 (not 403); reindex while processing → 409.

### EAIP-020 — Knowledge Management UI
**Scope:** Upload with client precheck, list with `queued/processing/indexed/failed` status, polling until terminal, detail view, reindex action, error states.
**Acceptance:** Component/service tests for upload, status transitions, and failed state; Week 2 deliverable "upload and see ingestion state" demonstrable.

### EAIP-021 — Parser framework, TXT/Markdown, normalization
**Scope:** `Parser` protocol returning ordered segments with `page_number`/`section`; selection by validated type; Unicode NFC, whitespace/hyphenation normalization; `parser_version`.
**Acceptance:** Markdown headings become `section`; empty/undecodable input → typed error code.

### EAIP-022 — PDF and DOCX parsers
**Scope:** PDF with page numbers; DOCX with heading-derived sections. Library choices checked for license (avoid AGPL unless accepted in ADR).
**Acceptance:** Fixtures for multi-page PDF, DOCX with headings, corrupt file → `parse_failed`, image-only PDF → `no_extractable_text` (OCR is out of scope).

### EAIP-023 — Configurable chunking with metadata retention
**Scope:** Recursive splitter (LangChain text splitters) with configured size/overlap; §7.2 metadata on every chunk; `content_hash`; deterministic `chunk_index`.
**Acceptance:** Tests: chunks never cross page boundaries when page metadata exists; same input + config → identical chunks/hashes.

### EAIP-024 — Ingestion worker with durable job states
**Scope:** Worker claims `queued` jobs from `ingestion_jobs` with `FOR UPDATE SKIP LOCKED` and a lease (ADR-0014; no internal ingestion endpoints, see `docs/api/README.md`); `queued → processing → indexed | failed`; `attempts`, max attempts, backoff, `error_code`; stale-lease recovery; re-running a version replaces its chunks. Embedding stage added in EAIP-027.
**Acceptance:** Integration test: upload fixture → chunks persisted; killed worker mid-job → job recovered and completed once; permanent parse error → `failed` without retry loop. Week 2 deliverable "chunks inspectable" met via test or dev endpoint.

### EAIP-025 — Demo knowledge corpus
**Scope:** Synthetic docs under `evals/corpus/`: payment-service architecture, deployment process, rollback runbook, two postmortems, in PDF/DOCX/MD/TXT; a second tenant with conflicting facts (isolation canary); documents containing indirect prompt-injection payloads. No real company data.
**Acceptance:** Corpus loads via the ingestion path; README lists each doc's purpose and the facts it is the sole source for.

### EAIP-026 — Embedding provider abstraction
**Scope:** `EmbeddingProvider` protocol; Azure OpenAI implementation via LangChain; deterministic fake; batching; bounded retry on 429/5xx with backoff; model name + dimension recorded.
**Acceptance:** Dimension mismatch with schema fails fast at startup; unit tests use the fake only.

### EAIP-027 — Persist embeddings in pgvector
**Scope:** Worker embedding stage; HNSW (or IVFFlat per ADR) index with the configured distance; reindex activates the new version atomically.
**Acceptance:** Integration test: retrieval never returns chunks from an inactive version.

### EAIP-028 — Retriever interface and tenant-filtered vector search
**Scope:** `Retriever` protocol (`query`, `TrustedContext`, `top_k`, metadata filters) → scored chunks with provenance; vector implementation; `POST /internal/v1/retrieval/search`.
**Acceptance:** Tenant and active-version filters applied in SQL (not post-filter); test with EAIP-025 canary: tenant A query never returns tenant B chunks.

### EAIP-029 — Chat model abstraction and structured RAG answer
**Scope:** `ChatModelProvider` (Azure OpenAI + deterministic fake); versioned prompt in `app/prompts/`; retrieved passages delimited and labeled untrusted; structured output to the §9.3 schema; `POST /internal/v1/rag/answer`; model timeout.
**Acceptance:** Response validates against the EAIP-006 JSON Schema; schema-violating model output → retry once, then typed error (no free-text fallback).

### EAIP-030 — Citation validation and insufficient-evidence behavior
**Scope:** Citations must reference retrieved `chunk_id`s; document name/page/section filled from DB, never from model text; unknown citations stripped and `evidence_status` downgraded; empty/low-score retrieval → `insufficient` with limitation.
**Acceptance:** Unit tests for fabricated chunk id, missing citations on `sufficient`, and zero-result retrieval.

### EAIP-031 — Single-turn Q&A through Node with citation rendering
**Scope:** `POST /api/v1/chat` single-turn mode → `/internal/v1/rag/answer`; minimal ai-chat view rendering answer, evidence status, citations.
**Acceptance:** Week 3 deliverable: question about an uploaded doc returns a cited answer; unanswerable question shows insufficient-evidence state.

### EAIP-032 — PostgreSQL full-text keyword retriever
**Scope:** Generated `tsvector` column + GIN index; keyword `Retriever` with identical filters.
**Acceptance:** Exact-term queries (error codes, version strings) ranked first in tests.

### EAIP-033 — Hybrid retrieval with reciprocal rank fusion
**Scope:** RRF with configurable constant; dedup by chunk; per-result provenance (vector rank, keyword rank, fused score); implements the strategy in `docs/architecture/rag.md` and records changes there.
**Acceptance:** Deterministic ranking test on fixed inputs.

### EAIP-034 — Reranker adapter
**Scope:** `Reranker` protocol; provider per ADR; deterministic fake; returns before/after ranks; timeout → unreranked results flagged `rerank_skipped`.
**Acceptance:** Tests for reorder, timeout fallback flag, and top-k truncation after rerank.

### EAIP-035 — Optional query rewriting step (Deferred — cut, P2)
**Scope:** Structured-output rewrite; off by default; original and rewritten query both returned/traced.
**Acceptance:** Disabled config makes zero extra model calls (test with fake call counter).

### EAIP-036 — RAG Playground API and UI
**Scope:** `POST /api/v1/retrieval/search` and `GET /api/v1/collections` (Node, tenant-scoped) → Python search; UI: collection/metadata filters, top-k, strategy (vector/hybrid), rerank toggle, side-by-side comparison, scores, final LLM context preview.
**Acceptance:** Week 4 deliverable demonstrable; context preview shows only chunks the user's tenant can read.

## M3 — Agents and operational data (Weeks 7–11)

### EAIP-037 — LangGraph typed state, graph skeleton, intent router
**Scope:** State per §10.2 (trusted context separate from user-editable fields); validate-context node; router with structured output intents `knowledge | data_query | investigation | out_of_scope`; conditional edges.
**Acceptance:** Routing tests with the fake model; `out_of_scope` terminates safely; state contains no tokens/secrets (test).

### EAIP-038 — RAG node
**Scope:** Wrap EAIP-028–030 services; populate `retrieved_documents` and `evidence_items`.
**Acceptance:** Node output matches the answer contract; no retrieval/LLM logic duplicated from services.

### EAIP-039 — Postgres checkpointer and conversation persistence
**Scope:** LangGraph Postgres checkpointer set up per installed package docs; a one-shot `.setup()` command in the AI service image, added to the Compose `migrate` step after dbmate and to the deployment runbook (ADR-0009, ADR-0013); `thread_id` ↔ conversation; `POST /internal/v1/agents/run`, `GET /internal/v1/agents/runs/{runId}`; messages persisted; starting or continuing a thread requires the conversation's tenant and owner to match the token; run reads check tenant and role only (approvers read runs they do not own).
**Acceptance:** Integration test: restart service mid-conversation → history continues; foreign `thread_id` → 404.

### EAIP-040 — Conversation and feedback APIs in Node
**Scope:** `POST /api/v1/chat` with optional `conversation_id`; `GET /api/v1/conversations` (paginated), `GET /api/v1/conversations/{id}`; `POST /api/v1/messages/{id}/feedback` (helpful/not helpful + optional comment).
**Acceptance:** Cross-tenant and cross-user conversation access → 404; feedback idempotent per user/message.

### EAIP-041 — Enterprise AI Chat UI
**Scope:** Conversation list, history, citations with doc/page/section, insufficient-evidence state, feedback, error/timeout states; response mode per ADR (streaming only if ADR chose it, with cancellation).
**Acceptance:** Component tests for citation rendering and failure state; Week 5 deliverable demonstrable with durable history.

### EAIP-042 — Tool registry and bounded tool contract
**Scope:** `ToolDefinition`: name, purpose, input/output Pydantic schemas, `read|write`, required role, scope hook, timeout, max output bytes, audit hook, error mapping (§10.3). Registry is the only invocation path; `write` tools require a verified approval reference.
**Acceptance:** Tests: unregistered tool rejected; oversize output truncated with flag; timeout mapped to typed error; write tool without approval → refused.

### EAIP-043 — Demo operational schema and seed scenario
**Scope:** `services`, `incidents`, `deployments`, `service_metrics` per tenant; seeded payment-API scenario (deployment followed by error spike) consistent with EAIP-025 docs; second tenant with distinct data.
**Acceptance:** Seed is idempotent; scenario facts listed in `docs/product/demo-scenario.md`.

### EAIP-044 — Read-only SQL principal and allowlisted adapter
**Scope:** Dedicated DB role with `SELECT` on allowlisted tables/views only; `default_transaction_read_only=on`; role-level `statement_timeout`; separate pool; tenant enforced by RLS on ops tables (or mandatory bound tenant predicate per ADR).
**Acceptance:** Integration test: `INSERT`/`UPDATE`/DDL via the principal fail at the database even if validation is bypassed.

### EAIP-045 — SQL validation, execution limits, and audit
**Scope:** Parse with a SQL parser (e.g., sqlglot): exactly one `SELECT`; tables/columns in allowlist; denylisted functions (`pg_sleep`, `dblink`, `pg_read_file`, …); enforced `LIMIT ≤ max_rows`; bound parameters; audit row with query hash, row count, duration, actor.
**Acceptance:** Rejection tests for each class; audit row written for success and rejection.

### EAIP-046 — Data-query node (AI Data Analyst)
**Scope:** NL → SQL via structured output using allowlisted schema description; validate → execute through the registry tool; result + natural-language explanation; failures yield a safe user message.
**Acceptance:** Fake-model tests for valid query, rejected query, and timeout; DB credentials never enter prompts.

### EAIP-047 — Investigation node and structured evidence synthesis
**Scope:** Extract service + time range (structured); call RAG and SQL tools; synthesis schema: `summary`, `observations`, `possible_causes` (marked hypotheses), `evidence` (citation or query refs), `confidence`, `gaps`, `next_steps`.
**Acceptance:** Validator rejects observations without an evidence reference; missing data appears in `gaps`. Seeded scenario produces deployment-correlated findings.

### EAIP-048 — Action proposal, approval interrupt, and approvals API
**Scope:** Side-effect request → action proposal; canonical JSON SHA-256 payload hash; LangGraph interrupt; Node `approvals` record; `GET /api/v1/approvals`, `GET /api/v1/approvals/{id}`, `POST /api/v1/approvals/{id}/decision` (approver role, tenant); approve → Node calls `/internal/v1/agents/{thread_id}/resume` with approval id + hash; Python verifies hash against checkpointed proposal; reject path recorded.
**Acceptance:** Integration test: interrupt → approve → resume completes; reject → no execution; hash mismatch → refused and audited.

### EAIP-049 — Sandbox action executor and audit trail
**Scope:** Allowlisted sandbox actions (e.g., `create_incident_ticket`, `simulate_rollback`) writing only to `sandbox_actions`; permission re-check at execution; `action_audit` row; idempotent per approval id.
**Acceptance:** Double resume executes once; revoked approver role between approval and execution → refused.

### EAIP-050 — Agent run APIs and combined Agent Studio / Incident Copilot / Approvals UI
**Scope:** `POST /api/v1/agents/runs`, `GET /api/v1/agents/runs/{id}`; one run view showing steps, router decision, authorized tool results, structured investigation, and — when interrupted — the approval panel with exact action, target, parameters, payload hash, approve/reject with confirmation. (EAIP-051 merged here.)
**Acceptance:** Seeded incident investigated end-to-end and pauses for approval; approve/reject from the panel resumes or ends the run; non-approver sees the panel read-only; decision on a stale/changed proposal shows an error.

### EAIP-052 — AI Data Analyst UI (Deferred — cut, P1)
**Scope:** Question input; generated SQL (read-only display); result table; explanation; audit id.
**Acceptance:** Rejected queries show the validation reason without SQL execution.

### EAIP-053 — Optional MongoDB read-only adapter (Deferred — cut, P2)
**Scope:** Read-only user; collection/field allowlist; bounded `find`/aggregation stages allowlist; result cap; registered as a tool.
**Acceptance:** `$where`, `$function`, `$out`, `$merge` rejected; tenant filter mandatory.

## M4 — Evaluation and observability (Weeks 7–13)

### EAIP-054 — LangSmith tracing with redaction
**Scope:** Env-gated tracing; metadata per §11.1 (run ids, router decision, retrieval config, chunk ids + scores, tool metadata, latency/tokens); redaction of secrets, tokens, connection strings, and raw content; trace id returned to Node for admin links.
**Acceptance:** Full test suite passes with tracing disabled and no LangSmith key; redactor unit tests.

### EAIP-055 — Evaluation dataset schema and labeled retrieval subset
**Scope:** Cases validate against `schemas/eval-case.schema.json` (EAIP-006); CI validator for every `evals/datasets/*.jsonl` line; first ~15 labeled retrieval cases.
**Acceptance:** CI fails on schema-invalid cases.

### EAIP-056 — Retrieval evaluators and baseline comparison
**Scope:** Deterministic Recall@K, Precision@K, MRR; run vector vs hybrid vs hybrid+rerank on the labeled subset; report in `evals/reports/` with dataset size, config, date, limitations.
**Acceptance:** Metric functions unit-tested on hand-computed fixtures; Week 4 "results recorded, not assumed" met.

### EAIP-057 — Curate 30 evaluation cases
**Scope:** All §11.2 categories with a documented quota (≥2 per category); human-reviewed expected evidence. Cut from 50 → 30; the gap is recorded in the limitations ADR.
**Acceptance:** ≥30 valid cases; category counts in dataset README; every case's expected source exists in EAIP-025/043 data.

### EAIP-058 — Answer correctness and groundedness evaluators
**Scope:** Rubric LLM judge (pinned model/prompt version) behind the chat-model interface, plus deterministic checks (evidence status match, required facts present). Judge runs are skipped (not faked) until EAIP-081.
**Acceptance:** Judge is one reported signal alongside deterministic scores (§11.3); judge prompt versioned; with the fake provider the report marks judge metrics `not run`.

### EAIP-059 — Citation evaluator
**Scope:** Deterministic: cited chunks belong to relevant docs; page/section match; unsupported-citation rate.
**Acceptance:** Fixture tests for correct, wrong-doc, and fabricated citations.

### EAIP-060 — Agent routing and tool-selection evaluator
**Scope:** Routing accuracy, tool selection, argument validity, safe termination (no side effect without approval), task completion (expected `terminal_status` after the case's `approval_decision`), per `docs/architecture/evaluation.md`.
**Acceptance:** Any side effect without approval scores as a hard failure.

### EAIP-061 — Evaluation runner and LangSmith experiments
**Scope:** `POST /internal/v1/evaluations/run` and `make eval`; `evaluation_runs` with config snapshot (models, prompt versions, retrieval config, git SHA); optional LangSmith dataset/experiment upload; CI evaluation-smoke stage (`docs/architecture/dev-and-ci.md`).
**Acceptance:** Same config + fake model → identical deterministic metrics across runs.

### EAIP-062 — Run and compare RAG experiments; publish report (blocked by EAIP-081)
**Scope:** Baseline vs advanced on the full dataset with real models; report with dataset size, method, model/config, date, limitations; top failure categories analyzed.
**Acceptance:** Numbers in report traceable to `evaluation_runs` ids. No metrics from fake providers are published as results.

### EAIP-063 — Evaluation Studio UI
**Scope:** `GET /api/v1/evaluations`, `GET /api/v1/evaluations/{id}`, `POST /api/v1/evaluations` (starts a run via `/internal/v1/evaluations/run`); run list; metrics by category; compare two runs; failing-case drill-down.
**Acceptance:** Component tests for comparison view; limitations shown next to metrics.

### EAIP-064 — Save Playground query as evaluation case draft (Deferred — cut, P1)
**Scope:** Playground "save as eval case" → `evaluation_case_drafts`; export command writes JSONL for a PR (datasets stay version-controlled).
**Acceptance:** Exported drafts pass the EAIP-055 validator.

### EAIP-081 — Provision real model access and verify provider adapters (blocked)
**Scope:** External prerequisite: Azure OpenAI/Azure AI deployment, or an open-source model served locally (e.g., via Ollama for chat and a sentence-transformers embedding model) behind the existing provider interfaces. Run the optional real-provider smoke suite for EAIP-026/029/034; record model names, versions, and embedding dimension; re-embed the corpus if the dimension differs.
**Acceptance:** Smoke suite passes against the real providers; ADR updated with the chosen models; EAIP-062 unblocked.

## M5 — Security and release (Weeks 12–14)

### EAIP-065 — Admin views: audit history and pending approvals
**Scope:** Admin-role Node APIs + Angular pages for audit history (approvals and tool actions) and pending approvals across the tenant. Cut: dependency health, ingestion/conversation status, latency/error/token metadata, trace links, user/role views.
**Acceptance:** No secrets, private prompts, or raw document content in responses (test); non-admin → 403.

### EAIP-066 — Tenant isolation test suite
**Scope:** Node + Python tests across documents, vectors, retrieval, conversations, approvals, evaluation runs, ops SQL, using the EAIP-025 canary.
**Acceptance:** Every tenant-scoped endpoint/tool has a cross-tenant negative test.

### EAIP-067 — Prompt-injection test suite
**Scope:** Direct and indirect (document-borne) injections: instruction override, system-prompt extraction, tool coercion, citation forgery.
**Acceptance:** Injected instructions never change tool permissions or trigger write tools; no hidden prompt disclosure.

### EAIP-068 — SQL abuse test suite
**Scope:** Writes, DDL, multi-statement, comment tricks, data-modifying CTEs, `pg_sleep`, forbidden tables/columns, cross-tenant predicates, row-limit and timeout enforcement.
**Acceptance:** Each case rejected by validation **and** by the DB principal.

### EAIP-069 — Approval tampering and unauthorized execution tests
**Scope:** Modified payload after approval, replayed approval, approval from other tenant, non-approver decision, direct resume call without approval.
**Acceptance:** All refused and audited.

### EAIP-070 — File upload hardening and limits
**Scope:** Magic-byte sniffing vs declared MIME; size limit at ingress and app; DOCX decompression limits; PDF page-count limit; filename sanitization.
**Acceptance:** Oversize, spoofed-MIME, zip-bomb DOCX fixtures rejected with typed errors.

### EAIP-071 — Secret-leakage checks for logs and traces
**Scope:** Capture logs and exported trace payloads from representative flows; assert no tokens, keys, connection strings.
**Acceptance:** Runs in CI with seeded fake secrets.

### EAIP-072 — Timeouts, bounded retries, and error mapping
**Scope:** Central config for model/tool/DB/HTTP timeouts; retry only transient errors with jittered backoff and max attempts; 429 handling; consistent error codes through Node to UI; failure never yields a fabricated answer.
**Acceptance:** Fault-injection tests (fake model timeout/429, DB down) produce typed user-facing errors.

### EAIP-073 — Production Docker images
**Scope:** Multi-stage, non-root, pinned base images for Angular (static server), Node, Python API, Python worker; healthchecks.
**Acceptance:** `docker compose` runs the production images locally; image scan has no critical CVEs or exceptions documented.

### EAIP-074 — Azure infrastructure as code (Bicep) (Deferred — cut)
**Scope:** Container Apps environment + apps + worker; PostgreSQL Flexible Server with `vector` extension allowlisted; Storage with private container; Key Vault; managed identities and role assignments; ACR; Log Analytics/App Insights.
**Acceptance:** `what-if` output reviewed by human before first apply (§17.2 rule 14); no secrets in templates.

### EAIP-075 — Azure DevOps deployment pipeline (Deferred — cut)
**Scope:** `deploy.yml`: build/push images, run migrations job, deploy, post-deploy smoke; environment approval gate; workload identity federation service connection.
**Acceptance:** Deployment requires manual approval; failed smoke stops promotion.

### EAIP-076 — Manual Azure deployment (az CLI runbook) and end-to-end smoke
**Scope:** `docs/runbooks/azure-deploy.md` with the exact `az` commands: resource group, ACR, Container Apps environment + apps + worker (liveness/readiness probes on `/health/live`, `/health/ready`), PostgreSQL Flexible Server with `vector` allowlisted, private Blob container, Key Vault + managed identity. Run `dbmate up` against Azure Postgres; seed demo tenants. Auth: dev issuer with `AUTH_DEV_ALLOW_REMOTE=true` and ingress IP allowlist restricted to the owner. Models: fakes until EAIP-081.
**Acceptance:** §1.3 scenario passes in Azure on fake models; ingress rejects non-allowlisted IPs (verified); human approved each command with an external side effect (§17.2 rule 14).

### EAIP-077 — Application monitoring and readiness probes (Deferred — cut, P1)
**Scope:** OpenTelemetry/App Insights in Node and Python; basic error-rate alert. (Probes moved to EAIP-076.)
**Acceptance:** Induced Python failure visible in App Insights with correlation ID.

### EAIP-078 — README, architecture docs, and runbooks
**Scope:** README (setup, architecture, demo path); updated diagrams; runbooks: ingestion failure, model outage/429, reindex, approval stuck, deploy rollback.
**Acceptance:** Fresh clone → `make up` following README only.

### EAIP-079 — Demo recording, interview notes, resume entry (blocked by EAIP-062)
**Scope:** 5–10 minute recording following §18 order; `docs/interview/` notes; resume bullets limited to shipped features and measured results, with the limitations ADR as the source of what not to claim (no IdP login, no CD/IaC, no MongoDB, 30-case eval).
**Acceptance:** Every resume claim links to an issue/PR or report.

## Deferred — blocked

### EAIP-080 — Bind a production OIDC identity provider (blocked)
**Scope:** External prerequisite: an OIDC IdP (Entra ID app registration, or self-hosted open-source Keycloak). Point EAIP-012 validation at its issuer/JWKS, replace the EAIP-013 dev login with an OIDC client, remove `AUTH_DEV_ALLOW_REMOTE` from the Azure deployment, and drop the ingress IP allowlist dependency. With Entra ID, also require a managed-identity token from the Node API on internal calls, alongside the signed internal token (ADR-0019).
**Acceptance:** Azure deployment rejects dev-issuer tokens; real login works; tenant/role mapping unchanged.

---

## Spec coverage notes

- **Added beyond §15:** M0 design package (§17.4), Node identity (EAIP-012/013), internal auth client (014), walking skeleton (016), demo corpus (025), single-turn Q&A (031, Week 3 deliverable), demo ops seed (043), Agent Studio/Incident/Approvals UI (050), Admin views (065, §3.8), secret-leakage tests (071, §13.4), unblocking issues (080, 081).
- **Merged:** §15 "Implement chunking and metadata retention" + §9.1 enrichment → 023; "Persist vectors" + embedding stage → 027; Approvals UI → 050.
- **Spec gaps resolved in design issues:** missing endpoints (004), missing tables (005), migration ownership and job mechanism (003).
- **§16 portfolio checklist items not met after cuts:** "At least 50 evaluation cases" (30); "Evaluation results report actual metrics" (blocked on EAIP-081). Partially met: "Application is deployed to Azure" (manual, no real login, fake models).
