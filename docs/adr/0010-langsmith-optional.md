# ADR-0010: LangSmith off by default, enabled per environment with redaction

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "LangSmith"

## Context

The spec wants traces and evaluation runs in LangSmith (§11) but also that tests and local work run without a LangSmith account (§4.2), and that secrets and sensitive content are redacted before export (§11.1).

LangSmith documentation (checked 2026-12-18): tracing is switched on with `LANGSMITH_TRACING=true` plus `LANGSMITH_API_KEY` and an optional `LANGSMITH_PROJECT`; `LANGSMITH_HIDE_INPUTS`, `LANGSMITH_HIDE_OUTPUTS`, and `LANGSMITH_HIDE_METADATA` hide whole fields; a `Client` accepts `hide_inputs` / `hide_outputs` functions for custom masking.

## Decision

- Tracing is **off unless `LANGSMITH_TRACING=true`** is set for that environment; tests and CI never set it.
- When on, the AI service builds its LangSmith client with `hide_inputs` / `hide_outputs` functions that apply the project's redactor (secrets, tokens, connection strings, and document or chunk text replaced by IDs and hashes) before anything leaves the process.
- `LANGSMITH_HIDE_INPUTS=true` and `LANGSMITH_HIDE_OUTPUTS=true` are the kill switch if redaction is in doubt.
- Each run's trace ID is returned to the Node backend and written to logs, so runs can be found with or without LangSmith.

## Consequences

- No test depends on LangSmith or network access.
- Traces show IDs, scores, timings, and tool metadata rather than raw content, which limits what can be debugged from LangSmith alone.
- The redactor is security-critical and gets its own tests (EAIP-054, EAIP-071).
