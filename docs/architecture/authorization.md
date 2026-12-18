# Identity and authorization

How a request's user, tenant, and roles are established, and what each role may do. Role meanings are decided in [ADR-0005](../adr/0005-role-model.md); token formats are in [`docs/api/authentication.md`](../api/authentication.md).

## Identity mapping

The same mapping serves the development issuer now and any OIDC identity provider later (EAIP-080); only configuration and the `users` rows change.

| Source | Becomes | Notes |
|---|---|---|
| Access token `iss` | `users.issuer` | Development issuer: `<public API URL>/api/v1/dev-auth` |
| Access token subject claim | `users.subject` | Claim name from `AUTH_SUBJECT_CLAIM`, default `sub`. For Entra ID set it to `oid`, which is stable across applications |
| `users.id` | Internal token `sub` (actor) | |
| `users.tenant_id` | Internal token `tid` | |
| `users.roles` | Internal token `roles` | |

- Tenant and roles always come from the `users` row. Role or group claims in an access token are ignored, so a misconfigured identity provider cannot grant roles.
- A valid token whose `(iss, subject)` has no active `users` row is refused (`403 forbidden`).
- Switching to a real identity provider means provisioning `users` rows with the new `issuer` and `subject`; no schema change.

## Endpoint rules

Each operation in `docs/api/openapi-public.yaml` and `docs/api/openapi-internal.yaml` declares its rule in an `x-authorization` extension, which is the single source for guards and tests:

```yaml
x-authorization:
  roles: [viewer, analyst]  # the caller needs at least one; [] only with scope: public
  scope: tenant             # public | tenant | owner
```

| Scope | Rule |
|---|---|
| `public` | No token. Used only by health probes and the development issuer. |
| `tenant` | The caller's tenant only. Lists are filtered by tenant in SQL; a resource fetched by ID from another tenant is `404`; created rows get the caller's tenant. |
| `owner` | As `tenant`, and the resource must also belong to the caller: their conversation, or a message in it. Another user's resource in the same tenant is also `404`. |

The Spectral ruleset fails any operation without a valid `x-authorization`. To print the whole matrix:

```sh
uv run --no-project --with pyyaml python -c "import yaml,sys; [print(f\"{m.upper():5} {p:48} {o['x-authorization']['scope']:7} {', '.join(o['x-authorization']['roles'])}\") for f in sys.argv[1:] for p,ops in yaml.safe_load(open(f))['paths'].items() for m,o in ops.items() if m != 'parameters']" docs/api/openapi-public.yaml docs/api/openapi-internal.yaml
```

The AI service enforces the internal rules against the roles in the internal token, independently of the Node API's check.

## Tool rules (§10.3)

Tools run inside the AI service with the `TrustedContext` of the run's actor. Tool names are provisional until EAIP-042 defines the registry.

| Tool | Class | Actor needs | Tenant rule | Audit |
|---|---|---|---|---|
| `retrieve_documents` | read | `viewer` or `analyst` | Tenant and active-version filters in SQL | None (traced) |
| `sql_query` | read | `analyst` | Runs as `eaip_sql_reader` with row-level security on the tenant ([ADR-0020](../adr/0020-row-level-security-scope.md)) | Every executed or rejected query |
| `propose_action` | proposal only | `analyst` | Proposal is stamped with the run's tenant | Approval record |
| Sandbox actions (`simulate_rollback`, `create_incident_ticket`) | write | Never invoked by the model directly: run only after an approval in the same tenant, decided by a user who holds `approver` at decision time and still holds it at execution | Approval, run, and token tenant must match | Every execution |

A `viewer` can chat through the agent graph, but the router's data and investigation paths stop with a permission explanation when the actor lacks `analyst`.

## Database roles

Each service connects with its own least-privilege role. Group roles (`NOLOGIN`) and their grants are created by migrations; login users with passwords are created outside migrations by a provisioning script that reads secrets from `.env` or Key Vault, so no password is ever committed.

| Role | Used by | Privileges |
|---|---|---|
| `eaip_owner` | Migration step | Owns all schemas and tables |
| `eaip_api` | Node API | `SELECT`, `INSERT`, `UPDATE` on its tables in `app`; `INSERT`, `SELECT` on `action_audit`; no `ops` access |
| `eaip_ai` | AI service and worker | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on its tables in `app` (chunk replacement needs `DELETE`); `INSERT`, `SELECT` on `action_audit`; checkpoint tables |
| `eaip_sql_reader` | SQL tool only | `SELECT` on `ops` tables; `default_transaction_read_only = on`; `statement_timeout` set; subject to forced RLS |

"Its tables" follows the writer split in [data-model.md](data-model.md#which-service-writes-what); both service roles may read every `app` table.
