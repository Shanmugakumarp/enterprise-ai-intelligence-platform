# ADR-0008: Private Azure Blob container; Azurite locally

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Object storage"

## Context

Uploaded originals must be stored privately, never exposed to browsers, and accessed with least privilege (§12.5). Tests should not need an Azure account (§13.2).

## Decision

- Originals go to a **private Azure Blob container**, keyed `{tenant_id}/{document_id}/{version_id}`.
- The Node backend writes; the Python worker reads. Both use the storage only through a small adapter interface.
- In Azure, both services authenticate with **managed identity** and a data-plane role scoped to the container; no account keys.
- Locally, **Azurite** (the open-source Azure Storage emulator) runs in Docker Compose with its well-known development connection string; unit tests use an in-memory fake adapter.
- No response ever contains a blob key or URL; downloads, if added later, stream through the backend.

## Consequences

- The same SDK code runs against Azurite and Azure, so integration tests exercise the real client.
- No secrets for storage in Azure; the only connection string is Azurite's public development one.
- Storage access is decoupled from tenancy checks: the backend must authorize the document before touching its blob.
