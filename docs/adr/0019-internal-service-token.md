# ADR-0019: Signed per-call token from the Node API to the AI service

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** Node-to-Python service authentication (`BUILD_SPEC.md` §4.1, §8.3; backlog EAIP-004)

## Context

The AI service must know which user and tenant every call is for, must not trust tenant IDs from the browser (§4.1), and re-checks authorization at tool boundaries. It sits on the internal network with no external ingress (ADR-0011). There is no identity provider or app registration (ADR-0004), and the backlog asked for a managed-identity variant for Azure.

Options considered:

1. **Shared secret header** (API key): authenticates the Node API but carries no user or tenant, so the tenant would have to travel in the body, which §8.3 forbids.
2. **Managed-identity tokens** (Entra ID): the Node API's managed identity gets a token for the AI service's app registration. This needs an app registration (not available) and, more importantly, identifies the calling service, not the user, so user and tenant would still need a second, signed carrier.
3. **Node-signed per-call JWT** with the user, tenant, roles, and correlation ID as claims, signed with a private key only the Node API holds.

## Decision

Option 3, specified in [`docs/api/authentication.md`](../api/authentication.md): ES256, `aud: eaip-ai-service`, 60-second lifetime, claims `sub`, `tid`, `roles`, `cid`, `jti`. The AI service verifies it on every `/internal` call and derives `TrustedContext` from it alone.

Managed identity is used where it fits: the Node API reads its signing key from Key Vault with its managed identity. A managed-identity token can be added later as a second check on the calling service, once an app registration exists (EAIP-080), without replacing the signed token.

## Consequences

- The AI service gets user, tenant, and roles it can trust without a database lookup, and the browser never controls them.
- An asymmetric key means a compromised AI service cannot mint tokens.
- No replay cache: a captured token is usable for up to 60 seconds, only from inside the internal network. Accepted for the first release.
- The Node API's signing key is now a critical secret; it lives in Key Vault in Azure and in an ignored local file in development.
