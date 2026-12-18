# ADR-0014: Ingestion job queue in PostgreSQL with `FOR UPDATE SKIP LOCKED`

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** ingestion job mechanism (backlog decision)

## Context

Ingestion runs asynchronously in a worker and needs durable status records so failed jobs can be retried safely (§4.1, §12.6). The spec already has an `ingestion_jobs` table. A separate broker (Azure Queue Storage, Service Bus, Redis) would add a service to run, secure, and keep consistent with that table.

## Decision

- `ingestion_jobs` is the queue. Workers claim the next job with `SELECT … FOR UPDATE SKIP LOCKED`, mark it `processing`, and set a lease expiry.
- A job whose lease expired is claimable again; `attempts`, a maximum attempt count, backoff, and `error_code` live on the row.
- Permanent errors (for example `parse_failed`) go straight to `failed` without retry.
- Workers poll on a short interval; no LISTEN/NOTIFY.
- Re-running a job for the same document version replaces that version's chunks, so a retry never duplicates them.

## Consequences

- No extra service: queue state and job status are the same row, updated in the same transaction as the work's results.
- Polling adds a few seconds of latency before a job starts; acceptable for document ingestion.
- Throughput is bounded by the database; ample at demo scale and revisited only with evidence.
