# Agent workflow

The LangGraph workflow behind Agent Studio, the Incident Copilot, and chat, refining `BUILD_SPEC.md` §10. One graph, not several agents. Run and approval APIs are in `docs/api/`; who may call what is in [authorization.md](authorization.md).

## State

One typed model (Pydantic) per run, persisted by the checkpointer ([ADR-0009](../adr/0009-langgraph-checkpointer.md)) on thread `conversation_id`. A conversation holds several runs, so every field marked **run** is reset to its empty value in the input of each new run; only **thread** fields carry over.

| Field | Scope | Type | Set by | Notes |
|---|---|---|---|---|
| `context` | run | `TrustedContext` (tenant, actor, roles, correlation ID) | `validate_context`, from the internal token | Read-only for every other node; never derived from request text |
| `conversation_id` | thread | UUID | First run | The thread ID |
| `run_id` | run | UUID | Run start | |
| `user_request` | run | string (≤ 4,000) | Run start | |
| `history` | run | last 10 messages of the conversation | `validate_context` | Bounded; read from `messages`, so it includes earlier runs' results |
| `route` | run | `Route` ([`common.schema.json`](../../schemas/common.schema.json); §10.2 calls it `intent`) | `router` | Persisted as `agent_runs.route` |
| `action_requested` | run | boolean | `router` | The request asks for a side effect |
| `authorized_scope` | run | collection and document filters | `validate_context` | Narrowing only; tenant comes from `context` |
| `retrieved` | run | up to 20 chunk refs (IDs, scores, ranks, text) | `rag` | Text is needed for generation; it inherits checkpoint retention |
| `tool_results` | run | list of `{tool, call_id, status, output_summary, audit_id}` | tool nodes | Output summaries are bounded (see tool policy) |
| `evidence` | run | list of `EvidenceItem` (`docs/api/shared.yaml`) | `rag`, `data_query` | Every claim in the result points here |
| `draft` | run | `Answer` or `Investigation` | `rag`, `synthesize` | Validated against its schema before leaving the node |
| `action_proposal` | run | `ActionProposal` with `payload_hash` | `propose_action` | |
| `approval` | run | `{approval_id, decision, payload_hash}` | resume input | Never set by a node |
| `errors` | run | list of `{node, code, retryable}` | any node | |
| `attempts` | run | node → count | any node | Bounds retries |

Never in state: tokens, secrets, connection strings, other tenants' data.

## Graph

```mermaid
flowchart TD
    start([Run request]) --> validate[validate_context]
    validate --> router[router]
    router -->|knowledge| rag[rag]
    router -->|data_query| dq[data_query]
    router -->|investigation| inv[investigate]
    router -->|action| propose[propose_action]
    router -->|out_of_scope or missing role| respond
    inv -->|retrieve| rag
    inv -->|query| dq
    rag -->|knowledge path| check{action_requested?}
    rag -->|investigation path| synth[synthesize]
    dq --> synth
    synth --> check
    check -->|no| respond[respond]
    check -->|yes| propose
    propose --> wait[[await_approval: interrupt]]
    wait -->|rejected| record[record_outcome]
    wait -->|approved| exec[execute_sandbox]
    exec --> record
    record --> respond
    respond --> done([Run result])
```

| Node | Does | Model call |
|---|---|---|
| `validate_context` | Checks the conversation belongs to the token's tenant and actor; resets run fields; loads `history` | No |
| `router` | Sets `route` and `action_requested` with structured output. A request that only asks for a side effect ("roll it back") is `action`; a question that also asks for one keeps its information route with `action_requested`. Sends the run to `respond` with a permission explanation when the route needs `analyst` and the actor lacks it | Yes |
| `rag` | Retrieval and the answer flow in [rag.md](rag.md#answering); in an investigation, retrieval only | Knowledge path only |
| `data_query` | Generates SQL from the allowlisted schema description and runs `sql_query` | Yes |
| `investigate` | Extracts service, time range, and incident context (missing ones become gaps), then runs `rag` (retrieval) and `data_query` | Yes |
| `synthesize` | Builds an `Investigation`, or for data questions an `Answer` whose citations are query-result citations of the run's audited `sql_query` calls; rejects observations without an evidence reference | Yes |
| `propose_action` | Calls the `propose_action` tool to build the proposal and its hash, filling target and parameters from the request and `history` | Yes |
| `await_approval` | `interrupt()` with the proposal; the run's status becomes `waiting_for_approval` | No |
| `execute_sandbox` | Verifies the approval (below) and calls the sandbox action | No |
| `record_outcome` | Writes the run's final status; audit rows come from the tools | No |
| `respond` | Returns the validated result | No |

Bounds: each model call is retried once on a schema failure, each tool once on a transient error; LangGraph's recursion limit is 25 steps. A run that exceeds a bound ends `failed` with the error code, never with an unvalidated answer.

## Tool policy (§10.3)

Every tool is registered with all of these fields (EAIP-042); the registry is the only way a node can call a tool.

| Field | Meaning |
|---|---|
| Name and purpose | Stable identifier and one sentence |
| Input schema | Pydantic model; invalid input is rejected before execution |
| Output schema and maximum size | Pydantic model; larger output is truncated and flagged |
| Class | `read`, `proposal`, or `write` |
| Actor needs | Roles the run's actor must hold |
| Tenant enforcement | How the tool confines itself to `context.tenant_id` |
| Timeout | Per call |
| Audit | What is written to `action_audit` |
| Errors | Typed codes the graph can act on |

### Catalogue

Names are fixed by EAIP-042; values are defaults.

| | `retrieve_documents` | `sql_query` | `propose_action` | `simulate_rollback`, `create_incident_ticket` |
|---|---|---|---|---|
| Purpose | Search the tenant's documents | Run one validated read-only query on `ops` | Turn a requested side effect into a proposal | Sandbox side effects; never real systems |
| Input | Query, `top_k` ≤ 20, strategy, filters | SQL ≤ 4,000 chars and bound parameters | Action from the allowlist, target, parameters valid for that action | The approved proposal's target and parameters |
| Output, max | ≤ 20 chunk refs, text ≤ 2,000 chars each | Columns and ≤ 200 rows, ≤ 64 KB, `truncated` flag | `ActionProposal` with `payload_hash` | Result written to `sandbox_actions` |
| Class | read | read | proposal | write |
| Actor needs | `viewer` or `analyst` | `analyst` | `analyst` | Never called by the model; runs only after an approval decided by an `approver` who still holds the role at execution |
| Tenant enforcement | `tenant_id` and active-version filters in SQL | `eaip_sql_reader` with forced row-level security ([ADR-0020](../adr/0020-row-level-security-scope.md)) | Proposal stamped with the run's tenant | Approval, run, and token tenant must match |
| Timeout | 10 s | 5 s statement timeout | — | 5 s |
| Audit | None (traced) | Every executed or rejected query | The approval record | Every execution, once per `approval_id` |
| Errors | `tool_timeout` (the run continues and records a gap) | `sql_rejected` with reason, `sql_timeout` | `action_not_allowed` | `approval_invalid`, `approver_role_revoked`, `payload_hash_mismatch` |

## Approval payload hash

The approval is bound to the exact proposal (§10.3, §12.4):

1. Payload = `{"action": …, "target": …, "parameters": …}`; nothing else (no IDs or timestamps), so equal proposals hash equally.
2. Canonicalize with the JSON Canonicalization Scheme, RFC 8785: Python `rfc8785` (0.1.4), Node `canonicalize` (5.1.0).
3. `payload_hash` = lower-case hex SHA-256 of the canonical UTF-8 bytes.
4. Parameters use strings and integers only; decimal values are strings, so no implementation differs on number formatting.

Checked three times: the Node API compares the approver's submitted hash with the stored proposal at decision; the AI service recomputes it from the checkpointed proposal at resume; `execute_sandbox` recomputes it before running.

Conformance vector, verified with both libraries:

```json
{"target": "payment-api", "action": "simulate_rollback", "parameters": {"to_version": "2.3.0", "reason": "Fehlerrate nach Bereitstellung — rollback", "environment": "prod-sandbox", "max_minutes": 15}}
```

canonicalizes to

```json
{"action":"simulate_rollback","parameters":{"environment":"prod-sandbox","max_minutes":15,"reason":"Fehlerrate nach Bereitstellung — rollback","to_version":"2.3.0"},"target":"payment-api"}
```

with SHA-256 `b805332a7746b557740690f238acbb268ac0740238c38f0fe992a92cd60eca46`. EAIP-048 turns this into a test in both services.
