# ADR-0020: Row-level security only where the SQL is model-generated

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** row-level security decision (`BUILD_SPEC.md` §12.1; backlog EAIP-005)

## Context

§12.1 asks to prefer PostgreSQL row-level security (RLS) where appropriate, without treating it as a substitute for application authorization. Two kinds of SQL reach the database:

- **Application SQL**, written by developers in the Node API and AI service, always parameterized with the tenant from the token and covered by tenant-isolation tests (EAIP-066).
- **Model-generated SQL** from the AI Data Analyst tool (EAIP-046), validated and allowlisted (EAIP-045) but ultimately written by a model that may omit or forge a tenant predicate.

RLS on every table would also have to cover pooled connections shared across tenants and the LangGraph checkpoint tables the package manages.

## Decision

- **RLS on every `ops` table**, forced (`ALTER TABLE … FORCE ROW LEVEL SECURITY`, so it also binds the table owner), with one policy `FOR ALL` whose `USING` and `WITH CHECK` are both `tenant_id = current_setting('app.tenant_id')::uuid`.
- The SQL tool runs each query in its own transaction as the read-only `eaip_sql_reader` login and first runs `SET LOCAL app.tenant_id = '<tenant from TrustedContext>'` (with the read-only and timeout settings in `docs/architecture/authorization.md`). If the setting is missing, `current_setting` raises and the query fails rather than returning everything.
- The demo seed writes each tenant's `ops` rows after `SET LOCAL app.tenant_id` for that tenant, so seeding works under the same policy, including on Azure where no role bypasses RLS.
- **No RLS on `app` tables** in the first release. Application code filters by tenant in SQL, and every tenant-scoped endpoint and tool has a cross-tenant test.
- Composite foreign keys `(tenant_id, parent_id)` in `app` stop rows from pointing at another tenant's parent.

## Consequences

- A model-generated query cannot read another tenant's operational data even if validation misses a predicate.
- Application tables depend on code discipline plus tests; a forgotten tenant filter is caught by EAIP-066, not by the database.
- Extending RLS to `app` later is additive: policies plus `SET LOCAL` in each service's transaction helper, recorded in a new ADR.
