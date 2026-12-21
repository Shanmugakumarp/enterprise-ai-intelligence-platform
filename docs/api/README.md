# API contracts

| File | Contents |
|---|---|
| [openapi-public.yaml](openapi-public.yaml) | Public API served by the Node.js backend to the Angular app (`/api/v1`) |
| [openapi-internal.yaml](openapi-internal.yaml) | Internal API served by the Python AI service to the Node.js backend (`/internal/v1`, `/health`) |
| [shared.yaml](shared.yaml) | Schemas, parameters, and error responses used by both |
| [authentication.md](authentication.md) | Public access tokens and the internal service token |

Lint (also the acceptance check for contract changes):

```sh
npx -y @stoplight/spectral-cli@6.17.1 lint docs/api/openapi-public.yaml docs/api/openapi-internal.yaml --fail-severity=warn
```

The ruleset is [`/.spectral.yaml`](../../.spectral.yaml): Spectral's OpenAPI rules plus project rules that fail on tenant, actor, or role fields in request bodies or non-path parameters, and on any operation without a valid `x-authorization` ([authorization.md](../architecture/authorization.md#endpoint-rules)).

## How each §8.3 rule is met

| `BUILD_SPEC.md` §8.3 rule | Mechanism |
|---|---|
| Use versioned routes | Paths start with `/api/v1` or `/internal/v1`. See [Versioning](#versioning). |
| Validate request and response contracts | Request bodies are validated at the controller boundary against these schemas (Zod schemas through Nest's `StandardSchemaValidationPipe`, [ADR-0021](../adr/0021-node-request-validation.md); FastAPI/Pydantic models) and rejected with `validation_failed`. Responses are checked against the OpenAPI files in contract tests (EAIP-014 onwards). |
| Consistent error objects with correlation IDs | Every error is an RFC 9457 `application/problem+json` body with `code` and `correlation_id`. See [Errors](#errors). |
| Pagination for list endpoints | Every list endpoint takes `limit` and `cursor` and returns `items` plus `next_cursor`. See [Pagination](#pagination). |
| Idempotency keys for retryable operations | `Idempotency-Key` header, required on uploads, reindex, and approval decisions. See [Idempotency](#idempotency). |
| Request size and time limits | Body, upload, and text-field limits plus per-call timeouts. See [Limits](#limits). |
| Streaming only where it materially helps; define cancellation | No streaming in the first release ([ADR-0015](../adr/0015-chat-request-response.md)); a client disconnect abandons the request. |
| Never accept identity or tenant scope from request bodies | Identity comes only from validated tokens ([authentication.md](authentication.md)). The two Spectral rules above enforce it on the contracts. |

## Versioning

- Additive changes stay in `v1`: new endpoints, new optional request fields, new response fields, new enum values on fields documented as open. Clients ignore unknown response fields.
- Anything else (removing or renaming a field, tightening validation, changing meaning) goes to `v2`, served alongside `v1` until the Angular app has moved.

## Errors

Every 4xx and 5xx response is `application/problem+json`, except the AI service's `/health/ready` probe, which answers `503` with its own small status body for the container platform:

```json
{
  "type": "https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform/blob/main/docs/api/README.md#errors",
  "title": "Document not found",
  "status": 404,
  "code": "not_found",
  "correlation_id": "4f0c2a1e-8c3b-4f5e-9a51-2a8f0e6b9d10"
}
```

- `code` is stable and machine-readable; `title` and `detail` are for people and may change.
- `detail` never contains secrets, stack traces, SQL, or other tenants' identifiers.
- A resource in another tenant, or another user's conversation, is `404 not_found`, the same as a missing one.
- `validation_failed` lists field problems in `errors`.

| Code | Status | Meaning |
|---|---|---|
| `validation_failed` | 400 | Request does not match the contract |
| `unauthenticated` | 401 | Token missing, expired, or invalid; the response does not say which check failed |
| `forbidden` | 403 | The caller's roles do not allow the operation |
| `not_found` | 404 | No such resource visible to the caller |
| `method_not_allowed` | 405 | The path exists but not for this HTTP method; the `Allow` header lists the methods it takes |
| `document_processing` | 409 | Reindex requested while the document is still processing |
| `approval_already_decided` | 409 | Decision on an approval that is no longer pending |
| `payload_hash_mismatch` | 409 | The approval's `payload_hash` differs from the stored proposal |
| `idempotency_in_progress` | 409 | A request with the same `Idempotency-Key` is still running |
| `payload_too_large` | 413 | Body or upload over the limit |
| `unsupported_media_type` | 415 | File type not PDF, DOCX, TXT, or Markdown, or wrong request content type |
| `content_mismatch` | 422 | File content does not match its declared or detected type |
| `idempotency_key_reused` | 422 | Same `Idempotency-Key` sent with a different request |
| `upstream_unavailable` | 503 | A dependency (AI service, database, model provider) is down |
| `upstream_timeout` | 504 | A dependency did not answer within its timeout |
| `internal_error` | 500 | Unexpected failure; details only in logs, under the correlation ID |

## Correlation IDs

- The Node API reads `X-Correlation-Id` from the request if it is a UUID, otherwise generates one.
- It returns the ID in the `X-Correlation-Id` header of every response, success or error, and in every problem body, writes it to every log line, and passes it to the AI service in the internal token (`cid`) and the same header. The header is a global convention and is not repeated on each operation in the OpenAPI files.
- The AI service logs it and attaches it to LangSmith run metadata when tracing is on.

## Pagination

- `limit`: 1–100, default 20. `cursor`: opaque string from the previous page.
- Response: `{ "items": [...], "next_cursor": "..." }`; `next_cursor` is `null` on the last page.
- Cursors encode the sort key and ID of the last item, so pages stay stable while new items arrive. Each list endpoint's sort order is stated in its response description.
- An invalid or foreign cursor is `400 validation_failed`.
- Exception: `listDevUsers` returns the short fixed list of seeded users as a plain array.

## Idempotency

For operations a client may retry after a network failure:

| Operation | `Idempotency-Key` |
|---|---|
| `uploadDocument`, `reindexDocument`, `decideApproval` | Required |
| `sendChatMessage`, `startAgentRun`, `startEvaluationRun` | Optional |

Semantics:

- The key is a client-generated UUID, scoped to tenant, actor, and operation, and kept for 24 hours.
- The API stores a hash of the request with the key: HTTP method, resolved path (so `/documents/A/reindex` and `/documents/B/reindex` differ), and the JSON body or the file checksum plus form fields.
- Same key, same request, first call finished with 2xx or 4xx: the stored status and body are returned again, with header `Idempotent-Replayed: true` (a global convention, like `X-Correlation-Id`).
- 5xx responses are not stored, so a retry with the same key runs the operation again.
- Same key, same request, first call still running: `409 idempotency_in_progress`.
- Same key, different request: `422 idempotency_key_reused`.
- Internal calls are idempotent by ID instead: resume by `approval_id`, evaluation runs by `evaluation_run_id`.

## Long-running runs and recovery

Agent runs and resumes are synchronous (ADR-0015) but may outlive the 60 s Node timeout. The rules that keep a run recoverable:

- The AI service checkpoints every step, so a run continues to completion or interrupt even if the Node API stopped waiting.
- **Approval records are reconciled on read.** `getAgentRun` asks the AI service for the run. If it is `waiting_for_approval` and has no approval record, the Node API creates one (`approvals.run_id` is unique, so this happens once).
- **Decisions are committed before resume.** `decideApproval` stores the decision, then calls resume. If resume fails or times out, the decision stands and the response omits `run`; the next `getAgentRun`, by any reader, sees an approved or rejected approval on a waiting run and calls resume again as the recorded approver (`docs/architecture/authorization.md`), which is idempotent by `approval_id`.
- Repeating the same decision by the same approver is treated as a retry and returns the stored outcome, not `approval_already_decided`; a different decision or a different approver still gets `409 approval_already_decided`.

## Limits

Defaults; each is configuration.

| Limit | Default | Error |
|---|---|---|
| JSON request body (Node and AI service) | 1 MiB | `413 payload_too_large` |
| Uploaded file | 25 MiB, counted while streaming | `413 payload_too_large` |
| Chat message, agent request | 4,000 characters | `400 validation_failed` |
| Retrieval query | 2,000 characters | `400 validation_failed` |
| `top_k` | 1–50 | `400 validation_failed` |
| Node → AI service: retrieval | 10 s | `504 upstream_timeout` |
| Node → AI service: RAG answer, agent run, resume | 60 s | `504 upstream_timeout` |
| Node → AI service: start evaluation run | 10 s (the run itself is asynchronous) | `504 upstream_timeout` |
| Node incoming request | 75 s | Connection closed; nothing partial is stored |

## Deviations from `BUILD_SPEC.md` §8

| Change | Reason |
|---|---|
| Added `GET /api/v1/conversations`, `POST /api/v1/messages/{id}/feedback`, `POST /api/v1/retrieval/search`, `POST /api/v1/agents/runs`, `GET /api/v1/agents/runs/{id}`, `GET /api/v1/admin/audit` | Needed by the stories in `docs/product/user-stories.md` (CH-03, CH-04, PG-01, AS-01, AD-02). |
| Added `GET /api/v1/approvals/{id}` | The approval panel shows one proposal (AS-04). |
| Added `GET /api/v1/collections` | The Playground lets users pick a collection (PG-01). |
| Added `POST /api/v1/evaluations`, `GET /api/v1/evaluations/{id}` | Analysts start runs and drill into results from the Studio (EV-02, EV-03). |
| Added `/api/v1/dev-auth/*` | Development issuer ([ADR-0004](../adr/0004-identity-oidc-with-dev-issuer.md)); exists only when `AUTH_MODE=dev`. |
| Added `GET /internal/v1/agents/runs/{runId}` | The Node API reads run steps from the AI service, which owns checkpoints, and reconciles approvals from them. |
| Added `conversation_id` to `/internal/v1/rag/answer` | Follow-up questions need the conversation's recent messages (CH-03). |
| Removed `POST /internal/v1/ingestion/jobs` and `GET /internal/v1/ingestion/jobs/{id}` | The Node API creates the document, version, and `queued` job row in one transaction, and the worker claims jobs from the table ([ADR-0014](../adr/0014-ingestion-job-queue.md)). An enqueue call would add a failure point between the two; status is read from the same rows. |
| Run IDs and checkpoint threads | `conversation_id` is the LangGraph thread ID, so `/internal/v1/agents/{thread_id}/resume` takes a conversation ID plus `run_id`. |
