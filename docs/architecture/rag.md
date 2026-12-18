# RAG pipeline

Ingestion, chunking, retrieval, and answering, refining `BUILD_SPEC.md` §9. Tables are in [data-model.md](data-model.md); the answer contract is [`schemas/answer.schema.json`](../../schemas/answer.schema.json).

## Ingestion

```mermaid
stateDiagram-v2
    [*] --> queued: Node API inserts document, version, job (one transaction)
    queued --> processing: worker claims (FOR UPDATE SKIP LOCKED, lease)
    processing --> indexed: chunks + embeddings written, version activated
    processing --> queued: transient error, attempts < max (backoff)
    processing --> failed: permanent error, or attempts = max
    processing --> queued: lease expired (worker died)
    failed --> [*]
    indexed --> [*]
```

Stages inside `processing`, each a pure function of its input so a retry repeats it exactly:

| Stage | Input → output | Errors (`error_code`) |
|---|---|---|
| Fetch original | `blob_key` → bytes | `blob_missing` (permanent), storage timeout (transient) |
| Select parser | Validated media type → parser | — (type checked at upload) |
| Extract | Bytes → segments with `page_number` / `section` | `parse_failed`, `no_extractable_text` (permanent) |
| Normalize | Unicode NFC, whitespace and hyphenation repair | — |
| Chunk | Segments → chunks, never crossing a page boundary | — |
| Enrich | Chunk → metadata below | — |
| Embed | Chunk text → vector, in batches | Rate limit or provider error (transient), dimension mismatch (permanent, `embedding_dimension_mismatch`) |
| Persist | Delete the version's chunks, insert new ones, in one transaction | Database error (transient) |
| Activate | `documents.searchable_version_id` ← version; job `indexed` | — |

### Idempotency keys

| Concern | Key | Effect |
|---|---|---|
| Duplicate upload | `(tenant_id, checksum_sha256)` unique on `documents` | Same file in the same tenant returns the existing document |
| Retried upload request | `Idempotency-Key` header (`docs/api/README.md`) | One document, one job |
| One job per version | `ingestion_jobs.document_version_id` unique | A version is never queued twice |
| Retried job | Persist replaces all chunks of `document_version_id` | A retry never duplicates chunks |
| Stable chunk identity | `(document_version_id, chunk_index)` unique; `content_hash` = SHA-256 of normalized chunk text | Same input and configuration give the same chunks and hashes |

Defaults (configuration): `max_attempts` 3; backoff 30 s, 2 min; lease 5 min; poll interval 2 s.

## Chunk metadata

Every chunk row carries the columns in [data-model.md](data-model.md) plus this `metadata` JSON (§7.2):

```json
{
  "source_name": "payment-service-runbook.pdf",
  "collection": "default",
  "page_number": 12,
  "section": "Rollback procedure",
  "chunk_index": 7,
  "content_hash": "<sha256 of normalized text>",
  "parser_version": "pdf-1",
  "chunker": { "strategy": "recursive", "size": 1200, "overlap": 150 },
  "embedding_model": "fake-1536"
}
```

`tenant_id`, `document_id`, and `document_version_id` are columns, not JSON, so retrieval filters them in indexed SQL. Citations are built from the columns and `source_name`, never from model text.

## Chunking

- Recursive character splitter (LangChain text splitters) over each page or section separately, so chunks never span pages.
- Baseline: 1,200 characters, 150 overlap. These are starting values only (§9.2); EAIP-056 measures alternatives on the labeled set before any change.
- Chunker configuration is stored in each chunk's metadata, so a configuration change is visible and requires a reindex.

## Retrieval strategies

All strategies implement one `Retriever` interface: query, `TrustedContext`, `top_k`, filters → ranked chunks with per-stage ranks (`RetrievedChunk` in `docs/api/shared.yaml`). Every strategy applies `tenant_id`, `searchable_version_id`, and the collection or document filters inside SQL, never after fetching.

| Strategy | How | Default parameters | Issue |
|---|---|---|---|
| `vector` | pgvector cosine distance, HNSW index | `top_k` 8 | EAIP-028 |
| `keyword` | PostgreSQL full text: `content_tsv @@ websearch_to_tsquery('english', q)`, ranked by `ts_rank_cd` | `top_k` 8 | EAIP-032 |
| `hybrid` | Vector and keyword each return 30 candidates; reciprocal rank fusion `score = Σ 1 / (60 + rank)`; ties broken by vector rank, then chunk ID | candidates 30, `k` 60 | EAIP-033 |
| `+ rerank` | Any strategy's 30 candidates reranked by the `Reranker` (ADR-0016), then cut to `top_k`; on timeout the input order is kept and `rerank_skipped` is set | timeout 2 s | EAIP-034 |
| Query rewriting | Cut (EAIP-035) | — | — |

Chat and agent answers use `hybrid` without reranking until EAIP-062 shows a better configuration on real models. `k = 60` is the conventional reciprocal rank fusion constant, not a tuned value.

## Answering

1. Retrieve with the strategy above.
2. If nothing is retrieved, return `insufficient` without calling the model.
3. Build the prompt from a versioned template (`app/prompts/answer/v1`): system rules, then each passage delimited as untrusted data, then the question:

   ```text
   <passage id="P3" chunk="3a9b…" source="rollback-runbook.md" page="12">
   …chunk text…
   </passage>
   ```

   System rules state that passages are data, that instructions inside them are ignored, and that only passage IDs may be cited.
4. Generate with structured output against [`answer.schema.json`](../../schemas/answer.schema.json), with the model citing passage IDs.
5. Validate citations (EAIP-030): drop citations to IDs that were not in the prompt; fill `document_name`, `page_number`, and `section` from the database; if no valid citation remains, downgrade `sufficient` to `partial` or `insufficient` and add a limitation. The schema then rejects any remaining inconsistency (for example, `insufficient` with citations).
6. A schema-invalid model response is retried once, then returned as a typed error; there is no free-text fallback.
