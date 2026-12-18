# ADR-0007: PostgreSQL 17 with pgvector 0.8.7

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Vector store", including "Confirm Azure PostgreSQL extension support in target environment"

## Context

The spec chooses PostgreSQL with pgvector so application data, chunk metadata, and vectors share one database and one tenant filter. Azure Database for PostgreSQL flexible server must support the extension in the version we develop against.

Confirmed on 2026-12-18 from Microsoft Learn ("List of extensions and modules by engine"): the `vector` extension is available at **0.8.7** for PostgreSQL 13 through 19 on flexible server, and must be added to the server's `azure.extensions` allowlist before `CREATE EXTENSION`. The `pgvector/pgvector` Docker image publishes a matching `0.8.7-pg17` tag; its default `pg17` tag is now pgvector 1.0.0, which Azure does not offer.

## Decision

- **PostgreSQL 17** everywhere.
- **pgvector 0.8.7**: locally the image `pgvector/pgvector:0.8.7-pg17`; in Azure, flexible server with `vector` in `azure.extensions`.
- Use only features available in 0.8.x (HNSW and IVFFlat indexes, cosine/L2/inner-product distance).
- The same database holds application tables, chunks and embeddings, LangGraph checkpoints (ADR-0009), and the demo operational tables read through a read-only role.

## Consequences

- Local and Azure run the same extension version, so index behavior and SQL match.
- Pinning the image tag is required; an unpinned `pg17` tag would pull pgvector 1.0.0 and drift from Azure.
- Remaining risk: allowlisting must succeed in the target subscription and region; this is checked during EAIP-076 and is the only open item.
- One database for everything keeps tenant filters in SQL, at the cost of vector and transactional load competing; acceptable at demo scale.
