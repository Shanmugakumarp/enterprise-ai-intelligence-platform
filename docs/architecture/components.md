# Components

The inside of the two backend containers. Folders follow `BUILD_SPEC.md` §6, plus Node modules for the endpoints EAIP-004 adds (`agents`, `retrieval`, `evaluations`, `admin`) and a `storage` adapter. §6's `data-sources` module is not needed: the only data source is the seeded demo schema, reached through the Python SQL tool. Each component lists the issues that build it.

## Node.js API

```mermaid
flowchart LR
    req["HTTP request"] --> auth

    subgraph api["Node.js API (NestJS)"]
        auth["auth<br/>Token validation, dev issuer, role guards<br/>EAIP-012"]
        tenants["tenants / users<br/>Tenant and role lookup<br/>EAIP-011, EAIP-012"]
        documents["documents<br/>Upload, list, reindex<br/>EAIP-018, EAIP-019"]
        conversations["conversations<br/>Chat, history, feedback<br/>EAIP-031, EAIP-040"]
        agents["agents<br/>Agent runs<br/>EAIP-050"]
        approvals["approvals<br/>Pending list, decisions<br/>EAIP-048"]
        retrieval["retrieval<br/>Playground search<br/>EAIP-036"]
        evaluations["evaluations<br/>Run summaries<br/>EAIP-063"]
        admin["admin<br/>Audit history, pending approvals<br/>EAIP-065"]
        audit["audit<br/>Decision audit records"]
        gateway["ai-gateway<br/>Signed internal calls to Python<br/>EAIP-014"]
        storage["storage<br/>Blob adapter<br/>EAIP-017"]
    end

    auth --> tenants
    auth --> documents & conversations & agents & approvals & retrieval & evaluations & admin
    documents --> storage
    documents & conversations & agents & approvals & retrieval & evaluations --> gateway
    approvals --> audit
    admin --> audit
    gateway --> py["Python AI service"]
```

Every feature module sits behind `auth`: a request reaches a controller only with a validated identity, a tenant, and the role the endpoint requires (ADR-0005).

## Python AI service and worker

```mermaid
flowchart LR
    call["Internal HTTP call"] --> sec

    subgraph aisvc["Python AI service (FastAPI)"]
        sec["core.security<br/>Verify internal token → TrustedContext<br/>EAIP-014"]
        apis["api<br/>ingestion, retrieval, rag, agents, evaluations<br/>EAIP-024, -028, -029, -039, -061"]
        retr["retrieval<br/>vector, keyword, hybrid (RRF), rerank<br/>EAIP-028, -032, -033, -034"]
        rag["application.rag<br/>Prompt assembly, structured answer,<br/>citation validation<br/>EAIP-029, EAIP-030"]
        agentgraph["agents<br/>LangGraph state, router, RAG / data /<br/>investigation nodes, approval interrupt<br/>EAIP-037, -038, -046, -047, -048"]
        tools["tools<br/>Registry; read-only SQL tool;<br/>sandbox executor<br/>EAIP-042, -044, -045, -049"]
        llm["llm / embeddings<br/>Provider interfaces + fakes<br/>EAIP-026, EAIP-029"]
        evals["evaluation<br/>Evaluators and runner<br/>EAIP-056 – EAIP-061"]
        obs["observability<br/>LangSmith client with redaction<br/>EAIP-054"]
    end

    subgraph wk["Ingestion worker"]
        jobs["workers<br/>Claim job, lease, retry<br/>EAIP-024"]
        parse["ingestion<br/>Parsers, normalization, chunking<br/>EAIP-021, -022, -023"]
    end

    sec --> apis
    apis --> rag & agentgraph & retr & evals
    agentgraph --> rag
    agentgraph --> tools
    rag --> retr
    rag --> llm
    retr --> llm
    agentgraph --> llm
    evals --> rag & agentgraph
    rag & agentgraph & retr -.-> obs
    jobs --> parse --> llm
    tools --> db[("PostgreSQL")]
    retr --> db
    jobs --> db
```

## Rules the components follow

- `TrustedContext` (tenant, actor, roles, correlation ID) is created only by `core.security` from the internal token and passed explicitly; nothing reads tenant from request bodies.
- Retrieval applies tenant and active-version filters in SQL, never after fetching.
- Only `tools` touches operational data, and only through the read-only database role (EAIP-044).
- Side effects run only in the sandbox executor, and only with an approval whose payload hash matches the checkpointed proposal (EAIP-048, EAIP-049).
- `llm`, `embeddings`, and the reranker are interfaces; features never import a provider SDK directly (ADR-0006).
