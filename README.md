# Enterprise AI Intelligence Platform

A portfolio application for engineering and operations teams: ingest technical documents, get answers grounded in cited evidence, compare retrieval strategies, and run a LangGraph incident-investigation agent that queries read-only operational data and waits for human approval before any action.

**Status:** design package (M0) complete; M1 foundation in progress. Built so far: the Python AI service scaffold with health probes, structured logging, and contract error responses ([`ai-service-python/`](ai-service-python/README.md)), and the Node.js API scaffold with startup config validation, correlation IDs, contract error responses, and aggregated health ([`backend-node/`](backend-node/README.md)).

## Documents

| File | Purpose |
|---|---|
| [`BUILD_SPEC.md`](BUILD_SPEC.md) | Product, architecture, security, testing, and delivery specification |
| [`ISSUE_BACKLOG.md`](ISSUE_BACKLOG.md) | All issues with schedule and dependencies, recorded decisions, cut features and what each cut costs |
| [`AGENTS.md`](AGENTS.md) | Rules and workflow for coding agents |

Planned stack: Angular, Node.js, Python + FastAPI, LangChain, LangGraph, LangSmith, PostgreSQL + pgvector, Azure Blob Storage, Docker Compose, Azure. Planned layout: `BUILD_SPEC.md` §6.

Known limitations of the planned release: `ISSUE_BACKLOG.md`, "Cuts and what they cost".

## Contributing

Run `pre-commit install` once per clone to enable the gitleaks secret scan. The issue workflow, branch naming, and pull request rules are in [`AGENTS.md`](AGENTS.md); issues are grouped by [milestone](https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform/milestones).
