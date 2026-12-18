# ADR-0006: Provider interfaces with deterministic fakes until real model access

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Model endpoint"

## Context

The spec suggests an existing Azure OpenAI or Azure AI deployment. None is available, and no quota or region can be confirmed. §4.2 already requires model access behind a small provider abstraction, and §13.5 wants deterministic fakes for most tests. The developer prefers open-source options where a choice exists.

## Decision

- The AI service talks to models only through three interfaces: `ChatModelProvider`, `EmbeddingProvider`, and `Reranker` (ADR-0016).
- **Deterministic fakes** implement all three and are the default in every environment until real access exists. A fake embedding is derived from a hash of the input text, so the same text always gets the same vector.
- Real adapters are written against the same interfaces through LangChain (Azure OpenAI first, as in the spec) but stay unverified until EAIP-081.
- EAIP-081 chooses the real provider: Azure OpenAI if access appears, otherwise open-source models served locally (for example Ollama for chat and a sentence-transformers embedding model).
- The embedding dimension is configuration. Fakes produce **1536**-dimension vectors, matching Azure OpenAI `text-embedding-3-small`. If EAIP-081 picks a model with another dimension, it ships a migration that changes the column and re-embeds the corpus.

## Consequences

- All features and tests run without any model account or network access, and tests are reproducible.
- Answers, routing, and investigations are canned; retrieval rankings on fake embeddings carry no meaning; LLM-judged metrics cannot run. Recorded in ADR-0017.
- Swapping providers touches configuration and one adapter, not the features.
- A dimension change needs a re-embed; the demo corpus is small, so this takes minutes.
- EAIP-081 records the chosen real models in a new ADR that supersedes the provider parts of this one and of ADR-0016.
