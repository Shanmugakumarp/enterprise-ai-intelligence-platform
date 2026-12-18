# ADR-0011: Azure Container Apps, deployed manually with `az`

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Deployment"

## Context

The spec suggests Azure Container Apps and an Azure DevOps deploy pipeline. The plan cuts infrastructure as code (EAIP-074) and the deploy pipeline (EAIP-075) to save time, and there is no identity provider, so the deployed app uses the development issuer (ADR-0004).

## Decision

- Run the Angular static site, the Node API, the Python AI API, and the Python ingestion worker as **Azure Container Apps** in one environment, with images in Azure Container Registry.
- Use managed PostgreSQL flexible server (ADR-0007), a private Blob container (ADR-0008), and Key Vault references for the few secrets; services use managed identity where Azure supports it.
- Only the Angular app and the Node API have external ingress; the Python services are internal.
- External ingress is restricted to an **IP allowlist** of the developer's addresses while the development issuer is in use.
- Deployment is **manual**, with every `az` command recorded in `docs/runbooks/azure-deploy.md` (EAIP-076). Migrations (ADR-0013) run before new revisions go live.

## Consequences

- No Kubernetes to operate; scaling, revisions, and probes come from the platform.
- The environment is not reproducible from code and there is no continuous deployment; recorded in ADR-0017.
- The deployed demo is private to allowlisted IPs until EAIP-080 brings real login.
