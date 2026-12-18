# Architecture

Diagrams follow the C4 levels: [context](context.md) (the system and who uses it), [containers](containers.md) (deployable parts and how they talk), [components](components.md) (inside the Node backend and the Python AI service). Decisions behind them are in [`docs/adr/`](../adr/README.md).

Data and access: [data model](data-model.md) (tables, schemas, which service writes what), [migrations](migrations.md) (order, running, rollback), [identity and authorization](authorization.md) (identity mapping, endpoint and tool rules, database roles).

Design of the AI behavior and delivery: [RAG pipeline](rag.md) (ingestion states, chunk metadata, retrieval strategies, answering), [agent workflow](agent.md) (graph state, nodes, tool policy, approval hash), [tracing and redaction](observability.md), [evaluation](evaluation.md) (dataset, quotas, metrics), [local development and CI](dev-and-ci.md). Machine-readable contracts: [`schemas/`](../../schemas/) (answer, evaluation case, shared enumerations) and [`docs/api/`](../api/README.md).

Later issues add runtime documents here, for example `request-flow.md` (EAIP-016); retrieval changes go into [rag.md](rag.md).
