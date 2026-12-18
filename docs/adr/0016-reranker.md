# ADR-0016: Reranker interface with a fake; open-source cross-encoder candidate

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** reranker provider (backlog decision)

## Context

The RAG Playground compares results before and after reranking (§3.2), and §9.2 lists reranking through a provider or model adapter. No hosted reranker is available, the developer prefers open source, and tests must be deterministic.

## Decision

- Reranking goes through a `Reranker` interface that takes the query and candidate chunks and returns them reordered with scores (ADR-0006).
- A **deterministic fake** is the default and the only implementation used in tests.
- The real candidate is an **open-source cross-encoder** run locally through sentence-transformers' `CrossEncoder` (sentence-transformers 6.3.0 declares Python 3.10–3.14). The model is chosen and verified in EAIP-081 with the other real models.
- If reranking times out, results are returned unreranked and flagged `rerank_skipped`.

## Consequences

- Before/after comparison works from day one, though fake reranking carries no quality signal.
- The open-source path needs no account, but adds PyTorch to the AI service image and CPU time per query; it becomes an optional dependency group so the default image stays small.
- Choosing a hosted reranker later is another implementation of the same interface.
