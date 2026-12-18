# ADR-0002: Python 3.13

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Python version"

## Context

The spec asks for a supported Python 3.12+ and for AI SDK compatibility to be confirmed before pinning. Declared Python support on PyPI on 2026-12-18:

| Package | Version | Python classifiers |
|---|---|---|
| langgraph | 1.3.4 | 3.11–3.13 |
| langchain / langchain-core | 1.7.0 / 1.9.5 | 3.11–3.14 |
| langsmith | 0.18.0 | 3.11–3.14 |
| fastapi | 0.168.3 | 3.11–3.15 |
| psycopg | 3.3.10 | 3.10–3.15 |
| langgraph-checkpoint-postgres | 3.3.0 | `>=3.11`, no classifiers |

LangGraph is the newest-version bottleneck: it declares support up to 3.13.

## Decision

Use **Python 3.13** for the AI service and worker: `requires-python = ">=3.13,<3.14"` and a `.python-version` file, both added in EAIP-007.

## Consequences

- Every core AI dependency declares support for the chosen version.
- Python 3.13 receives security fixes until October 2029, beyond the project's horizon.
- The development machine's default Python is 3.15; uv installs and uses 3.13 for the project, so no manual install is needed.
- Moving to 3.14 is a new ADR once LangGraph declares support.
