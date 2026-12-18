# Tracing and redaction

What the AI service records about each run and how it is redacted before leaving the process, refining `BUILD_SPEC.md` §11.1. Tracing is off unless `LANGSMITH_TRACING=true` ([ADR-0010](../adr/0010-langsmith-optional.md)); the same fields go to structured logs either way.

## Trace fields

Every trace carries `run_id`, `conversation_id`, `correlation_id`, a SHA-256 of `tenant_id` (not the raw ID), and the configuration name and prompt versions.

| Step | Recorded | Not recorded |
|---|---|---|
| Request | Run and graph IDs, entry point (chat or agent run), request length and hash | Request text |
| `router` | Chosen `route`, `action_requested`, model name, latency, token counts | Model reasoning text |
| Retrieval | Strategy, `top_k`, filters (collection names, document count), candidate counts, chunk IDs with scores and per-stage ranks, `rerank_skipped`, latency | Chunk text, query text |
| Model calls | Provider, model, prompt template and version, input and output token counts, latency, cost when the provider reports it, schema-retry count | Prompt and completion text |
| Tools | Tool name, `call_id`, input field names and sizes, SQL statement hash and validation outcome, row count, truncation flag, `audit_id`, latency, error code | Tool input values and result rows |
| Retries and fallbacks | Node, attempt number, error code, `rerank_skipped`, timeout events | |
| Result | Final status, evidence status, citation chunk IDs, count of dropped citations, investigation confidence, error code | Answer text |

Text is replaced by `{"sha256": …, "length": …}`, which still lets two traces be compared for identical input.

## Redaction

The LangSmith client is built with `hide_inputs` and `hide_outputs` functions (ADR-0010) that apply, in order:

1. **Allowlist:** keep only the fields in the table above; drop everything else.
2. **Text to hash:** replace any remaining string longer than 200 characters with `{"sha256", "length"}`.
3. **Secret patterns:** replace matches with `[REDACTED:<kind>]`:

| Kind | Pattern (case-insensitive) |
|---|---|
| `bearer` | `Bearer\s+[A-Za-z0-9._~+/=-]+` |
| `jwt` | `eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+` |
| `connection_string` | `(postgres(ql)?\|mongodb(\+srv)?\|redis)://[^\s"']+` and `AccountKey=[^;\s]+` |
| `private_key` | `-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+?-----END [A-Z ]*PRIVATE KEY-----` |
| `api_key` | `(api[_-]?key\|secret\|password\|token)["']?\s*[:=]\s*["']?[^\s"',]{8,}` and OpenAI-style `sk-[A-Za-z0-9_-]{20,}` |

The same redactor runs on application log records. `LANGSMITH_HIDE_INPUTS=true` and `LANGSMITH_HIDE_OUTPUTS=true` remain the kill switch. EAIP-054 implements the redactor with unit tests per pattern; EAIP-071 checks real traces and logs for leaks.
