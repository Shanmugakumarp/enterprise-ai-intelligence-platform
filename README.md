# Enterprise AI Intelligence Platform

A portfolio application for engineering and operations teams: ingest technical documents, get answers grounded in cited evidence, compare retrieval strategies, and run a LangGraph incident-investigation agent that queries read-only operational data and waits for human approval before any action.

**Status:** planning complete, implementation starting with milestone M0 (design package). Nothing below is built yet.

## Documents

| File | Purpose |
|---|---|
| [`BUILD_SPEC.md`](BUILD_SPEC.md) | Product, architecture, security, testing, and delivery specification |
| [`ISSUE_BACKLOG.md`](ISSUE_BACKLOG.md) | All issues with schedule and dependencies, recorded decisions, cut features and what each cut costs |
| [`AGENTS.md`](AGENTS.md) | Rules and workflow for coding agents |

Planned stack: Angular, Node.js, Python + FastAPI, LangChain, LangGraph, LangSmith, PostgreSQL + pgvector, Azure Blob Storage, Docker Compose, Azure. Planned layout: `BUILD_SPEC.md` §6.

Known limitations of the planned release (no production login, fake models until real model access, 30-case evaluation set, manual Azure deployment) are listed in `ISSUE_BACKLOG.md` under "Cuts and what they cost".

## Contributing

1. Clone, then run `pre-commit install` to enable the gitleaks secret scan.
2. Pick the next open issue in the [milestones](https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform/milestones); one issue per branch (`eaip-NNN-<slug>`) and per pull request.
3. Fill in the pull request template; `main` accepts changes only through reviewed pull requests.
