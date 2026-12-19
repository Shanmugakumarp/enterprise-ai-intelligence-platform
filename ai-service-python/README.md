# AI service (Python)

Internal FastAPI service called only by the Node API ([`docs/api/openapi-internal.yaml`](../docs/api/openapi-internal.yaml)). Python 3.13 ([ADR-0002](../docs/adr/0002-python-version.md)), managed with uv ([ADR-0003](../docs/adr/0003-python-package-manager.md)).

## Commands

Run from this directory. uv installs Python 3.13 and the locked dependencies on first use.

| Task | Command |
|---|---|
| Install (CI, Docker) | `uv sync --locked` |
| Tests | `uv run pytest` |
| Lint | `uv run ruff check` |
| Format check | `uv run ruff format --check` |
| Type check (strict) | `uv run mypy` |
| Run locally | `uv run --env-file ../.env uvicorn app.main:create_app --factory --port 8000` |

`uv run pytest` needs no database: API tests replace the database check with a fake, and the integration test for an unreachable database points the real pool at a closed local port. To also run the integration test against a live PostgreSQL, set `TEST_DATABASE_URL`:

```sh
TEST_DATABASE_URL=postgresql://user:password@127.0.0.1:5432/eaip uv run pytest
```

## Configuration

Read from the environment at startup by `app/core/config.py` (pydantic-settings); a missing or invalid value stops the service before it accepts requests. Placeholders are in [`../.env.example`](../.env.example).

| Variable | Default | Meaning |
|---|---|---|
| `AI_DATABASE_URL` | required | libpq connection string for the `eaip_ai` login user ([authorization.md](../docs/architecture/authorization.md#database-roles)) |
| `AI_LOG_LEVEL` | `INFO` | `DEBUG`, `INFO`, `WARNING`, or `ERROR` |
| `AI_DB_POOL_MIN_SIZE` / `AI_DB_POOL_MAX_SIZE` | `1` / `10` | psycopg connection pool bounds |
| `AI_READINESS_TIMEOUT_SECONDS` | `2` | Upper bound for the database check in `/health/ready` |

## What is in place

- **Probes.** `GET /health/live` always answers `200 {"status":"ok"}`. `GET /health/ready` runs `SELECT 1` through the connection pool within `AI_READINESS_TIMEOUT_SECONDS` and answers `200` or `503` with the `Probe` body (`{"status":"down","checks":{"database":"down"}}`), not problem details. The pool opens without waiting for the database, so the service starts while PostgreSQL is down and turns ready once it is reachable; connections are validated on checkout, so a database restart is noticed by the next probe.
- **Correlation IDs.** `X-Correlation-Id` is accepted when it is a UUID and replaced with a new UUID otherwise, then returned on every response. It is held in a `contextvars.ContextVar` for the duration of the request; Python copies context variables into tasks and worker threads, which is how log lines and error bodies deep inside a request see it without passing it around.
- **Errors.** Every error is `application/problem+json` with `code` and `correlation_id` ([docs/api/README.md](../docs/api/README.md#errors)). FastAPI's default `422` for invalid requests is mapped to the contract's `400 validation_failed`, with each problem reported as `{field, message}` and never the rejected value. Unexpected exceptions become `500 internal_error` with no detail; the traceback goes only to the log. Codes come only from the catalogue: statuses that have several codes there (409, 422) are not mapped yet, so raising one surfaces as `500 internal_error` until the feature that needs it adds an explicit code.
- **Logs.** One JSON object per line on stdout, including uvicorn's own messages, each with `correlation_id`. Every request logs `method`, `path`, `status`, and `duration_ms`; query strings and bodies are not logged.

The middleware is plain ASGI rather than Starlette's `BaseHTTPMiddleware`, so the context variable it sets is visible to the endpoint and exception handlers, and the last-resort `500` handler runs inside the correlation-ID middleware (Starlette's own catch-all runs outside it, where the ID is already gone).

## Layout

Follows `BUILD_SPEC.md` §6. Each package under `app/` carries a docstring naming what will live there; issues fill them in. Two deviations:

- Migrations live in [`../db/migrations/`](../db/migrations/), owned by neither service ([ADR-0013](../docs/adr/0013-database-migrations.md)); the service never migrates at startup.
- `tests/unit/` and `tests/security/` are created with their first tests; today's tests are `tests/api/` (HTTP behaviour through the app factory) and `tests/integration/` (readiness with a real psycopg pool).
