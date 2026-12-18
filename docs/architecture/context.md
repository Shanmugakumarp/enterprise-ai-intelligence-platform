# System context

Who uses the platform and which external systems it depends on. Personas are described in [`docs/product/README.md`](../product/README.md).

```mermaid
flowchart TB
    dev["Engineering developer"]
    sre["SRE / operations engineer"]
    support["Technical support"]
    mgr["Engineering manager"]
    admin["Platform administrator"]

    eaip["Enterprise AI Intelligence Platform<br/>Document Q&A with citations, retrieval playground,<br/>incident-investigation agent with human approval,<br/>evaluation studio"]

    idp["Identity provider<br/>(none yet: development issuer inside the platform, ADR-0004)"]
    models["Model provider<br/>(deterministic fakes now; Azure OpenAI or local open-source models later, ADR-0006)"]
    langsmith["LangSmith<br/>(optional tracing and experiments, ADR-0010)"]
    azure["Microsoft Azure<br/>(Container Apps, PostgreSQL, Blob Storage, Key Vault, ADR-0011)"]

    dev & sre & support & mgr & admin -->|"Browser, HTTPS"| eaip
    eaip -.->|"Validates OIDC tokens"| idp
    eaip -.->|"Chat, embeddings, reranking"| models
    eaip -.->|"Redacted traces"| langsmith
    eaip -->|"Runs on"| azure
```

Dashed lines are dependencies that are optional or not yet connected to a real system.

## Boundaries

- Users reach the platform only through the browser application; no AI or data service is exposed to them directly.
- Model providers and LangSmith receive only what the AI service sends them; LangSmith exports are redacted first.
- Operational data (services, incidents, deployments, metrics) is seeded demo data inside the platform's database, not an external system (§3.5).
