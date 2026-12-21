# Application API (Node.js)

The API the Angular app calls ([`docs/api/openapi-public.yaml`](../docs/api/openapi-public.yaml)). Node.js 26 LTS and NestJS 12 ([ADR-0001](../docs/adr/0001-node-runtime-and-framework.md)) on the Express adapter, ESM, TypeScript 6 in strict mode.

## Commands

Run from this directory with Node 26 (`.nvmrc`; e.g. `fnm use` or `nvm use`).

| Task                 | Command                                                 |
| -------------------- | ------------------------------------------------------- |
| Install (CI, Docker) | `npm ci`                                                |
| Tests                | `npm test`                                              |
| Lint                 | `npm run lint`                                          |
| Format check         | `npm run format:check`                                  |
| Type check           | `npm run typecheck`                                     |
| Build                | `npm run build`                                         |
| Run locally          | `npm run build && node --env-file=../.env dist/main.js` |

`npm test` needs no running services: HTTP tests replace the database and AI-service checks with fakes, and the integration tests point the real checks at closed local ports or a throwaway in-process HTTP server. The startup test builds `dist/` and runs it with invalid configuration. To also check the database against a live PostgreSQL, set `TEST_DATABASE_URL`:

```sh
TEST_DATABASE_URL=postgresql://user:password@127.0.0.1:5432/eaip npm test
```

## Configuration

Read from the environment at startup by `src/shared/config.ts` (Zod, [ADR-0021](../docs/adr/0021-node-request-validation.md)). A missing or invalid value stops the process with exit code 1 before it listens, logging one `fatal` line that names each bad variable and the rule it broke, never the value. The loaded database URL is a `Secret`: it renders as `[REDACTED]` in JSON, `util.inspect`, and string conversion, and only `reveal()` returns it. Placeholders are in [`../.env.example`](../.env.example).

| Variable                      | Default   | Meaning                                                                                                                    |
| ----------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------- |
| `API_DATABASE_URL`            | required  | `postgres://` URL for the `eaip_api` login user ([authorization.md](../docs/architecture/authorization.md#database-roles)) |
| `API_AI_SERVICE_URL`          | required  | Origin of the Python AI service, e.g. `http://localhost:8000`                                                              |
| `API_PORT`                    | `3000`    | Listening port                                                                                                             |
| `API_LOG_LEVEL`               | `info`    | `debug`, `info`, `warn`, or `error`                                                                                        |
| `API_DB_POOL_MAX_SIZE`        | `10`      | node-postgres pool size                                                                                                    |
| `API_HEALTH_CHECK_TIMEOUT_MS` | `2000`    | Upper bound for each dependency check in `GET /api/v1/health`                                                              |
| `API_JSON_BODY_LIMIT_BYTES`   | `1048576` | Largest accepted JSON body (1 MiB, [Limits](../docs/api/README.md#limits))                                                 |

## What is in place

- **Health.** `GET /api/v1/health` (public) checks the database (`SELECT 1` through the pool) and the AI service (`GET /health/ready`, sent with the request's `X-Correlation-Id`) in parallel, each within `API_HEALTH_CHECK_TIMEOUT_MS`, and always answers `200` with the `Health` body: `ok` when both are up, `down` when both are down, `degraded` otherwise. A check that times out or throws counts as down and is logged with the error's class only. The timeout applies to the health check only, not to the pool's other users. The pool connects lazily, so the API starts while PostgreSQL is down.
- **Correlation IDs.** `X-Correlation-Id` is kept when it is a UUID (lower-cased) and replaced with a new v4 UUID otherwise, then returned on every response. It lives in an `AsyncLocalStorage` for the request, so log lines anywhere inside it carry it. The middleware is registered first, ahead of the body parser, so even a `413` has the ID.
- **Errors.** Every error is `application/problem+json` with `code` and `correlation_id` ([docs/api/README.md](../docs/api/README.md#errors)), from one global filter (`src/shared/problem.ts`). Schema validation (`@Body({ schema })` with Zod, through Nest's `StandardSchemaValidationPipe`) becomes `400 validation_failed` with `{field, message}` per problem and never the rejected value; malformed JSON is `400 validation_failed`. An unknown path is `404 not_found`; a known path with the wrong method is `405 method_not_allowed` with `Allow`. Unexpected exceptions become `500 internal_error` with no detail; the stack goes only to the log. `detail` is included only for exceptions raised after a route matched, so framework messages that echo the path or body never reach the client. Codes come only from the catalogue: a status with several codes there (409, 422) surfaces as `500 internal_error` until the feature that needs it adds an explicit code.
- **Body limit.** JSON bodies over `API_JSON_BODY_LIMIT_BYTES` get `413 payload_too_large`. Only JSON is parsed; uploads (EAIP-018) get their own streaming limit.
- **Logs.** One JSON object per line from Nest's `ConsoleLogger` (`error` and `fatal` on stderr, the rest on stdout), each with `correlation_id`. Every request logs `method`, `path`, `status`, and `duration_ms`; query strings and bodies are not logged.

## Layout

Follows `BUILD_SPEC.md` §6 with the module list in [ADR-0018](../docs/adr/0018-node-backend-modules.md). Feature folders are created by the issue that builds them ([components.md](../docs/architecture/components.md)); today:

| Path                                                             | Contents                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                                                    | Entry point: validate configuration, build the app, listen                                                |
| `src/app/`                                                       | `createApp()` (middleware order, body parser, filter, validation pipe), root module, health controller    |
| `src/ai-gateway/`                                                | AI-service readiness check; the signed internal client and this folder's Nest module arrive with EAIP-014 |
| `src/shared/`                                                    | Configuration, correlation IDs, logger, request log, problem details, database pool, `HealthCheck` type   |
| `test/unit/`, `test/http/`, `test/integration/`, `test/process/` | Configuration rules; HTTP behaviour through `createApp()`; real dependency checks; the built entry point  |
