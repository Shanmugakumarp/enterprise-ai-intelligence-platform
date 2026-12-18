# Containers

The deployable parts, what each owns, and how they communicate. Responsibilities follow `BUILD_SPEC.md` §4.1.

```mermaid
flowchart TB
    browser["Browser"]

    subgraph platform["Enterprise AI Intelligence Platform"]
        spa["Angular SPA<br/>Module UIs; no credentials, no direct data or model access"]
        api["Node.js API (NestJS)<br/>Authentication, tenant and role checks, documents,<br/>conversations, approvals, audit, AI gateway"]
        ai["Python AI service (FastAPI)<br/>Retrieval, RAG answers, LangGraph agent,<br/>tools, evaluation runner"]
        worker["Python ingestion worker<br/>Parse, chunk, embed, index"]
        migrate["Migration job (dbmate + checkpointer setup)<br/>Runs before services start"]
        db[("PostgreSQL 17 + pgvector<br/>App data, chunks and vectors, ingestion queue,<br/>LangGraph checkpoints, demo operational data")]
        blob[("Blob Storage (private)<br/>Original uploaded files")]
    end

    models["Model provider<br/>(fakes until EAIP-081)"]
    langsmith["LangSmith (optional)"]

    browser -->|"HTTPS, static files"| spa
    browser -->|"HTTPS JSON, bearer token"| api
    api -->|"HTTP JSON + signed internal token<br/>(EAIP-004)"| ai
    api -->|"SQL"| db
    api -->|"Write originals"| blob
    ai -->|"SQL; read-only role for demo data"| db
    worker -->|"Claim jobs, write chunks and vectors"| db
    worker -->|"Read originals"| blob
    ai & worker -.-> models
    ai & worker -.->|"Redacted traces"| langsmith
    migrate -->|"Schema changes"| db
```

## Responsibilities and trust

| Container | Owns | Trusts |
|---|---|---|
| Angular SPA | Presentation and navigation | Nothing; every request is checked by the API |
| Node.js API | Identity and tenant context, role checks, application APIs, upload orchestration, approval records, audit of decisions | Tokens it has validated (ADR-0004); roles from its own database |
| Python AI service | Retrieval, LLM calls, LangGraph runs and checkpoints, tool execution, evaluation, tracing | Only the tenant and actor in the signed internal token from the Node API; re-checks authorization at tool boundaries |
| Python ingestion worker | Parsing, chunking, embedding, indexing, job status | Jobs created by the Node API in the database |
| Migration job | Schema history (ADR-0013) | Runs with schema-owner credentials, separate from service credentials |
| PostgreSQL | All structured data | Enforces the read-only role on demo operational tables |
| Blob Storage | Original files | Access only through managed identity in Azure (ADR-0008) |

## Locally and in Azure

| Container | Local (Docker Compose) | Azure (ADR-0011) |
|---|---|---|
| Angular SPA | Dev server or static container | Container App, external ingress, IP allowlist |
| Node.js API | Container | Container App, external ingress, IP allowlist |
| Python AI service | Container | Container App, internal ingress |
| Python ingestion worker | Container | Container App, no ingress |
| Migration job | One-shot `migrate` service | Run before each release |
| PostgreSQL | `pgvector/pgvector:0.8.7-pg17` | Flexible server, PostgreSQL 17, `vector` allowlisted |
| Blob Storage | Azurite | Storage account, private container |
