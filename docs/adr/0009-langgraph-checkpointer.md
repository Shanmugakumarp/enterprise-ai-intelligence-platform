# ADR-0009: LangGraph checkpoints in PostgreSQL with `langgraph-checkpoint-postgres`

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Checkpointer"

## Context

Agent runs must survive restarts and pause for approval (§3.4, §7.1). The spec asks for a supported LangGraph integration whose tables follow that integration's own setup procedure, not a custom schema.

The package README (`langgraph-checkpoint-postgres` 3.3.0, checked 2026-12-18) states: call `.setup()` once to create the required tables; when passing your own connections to `PostgresSaver` / `AsyncPostgresSaver`, open them with `autocommit=True` and `row_factory=dict_row` (psycopg 3).

## Decision

- Use **`langgraph-checkpoint-postgres`** with `AsyncPostgresSaver` in the FastAPI service, on a psycopg 3 pool configured as the README requires.
- The checkpoint tables live in the application database (ADR-0007) and are owned by the package.
- `.setup()` runs as a one-shot command from the AI service image in the migration step, right after dbmate (ADR-0013), never at service startup. EAIP-039 builds the command and adds it to that step.
- A `thread_id` identifies a run's state but is not authorization: the service checks that the conversation belongs to the caller's tenant and user before loading a thread.

## Consequences

- Durable state, interrupts, and resume come from the supported library, with no hand-written checkpoint schema.
- Package upgrades may change checkpoint tables; the upgrade PR reruns `.setup()` in the migration step and is tested against a database with existing checkpoints.
- Checkpoints may contain request text and tool results, so they inherit the database's tenant-protection and retention rules.
