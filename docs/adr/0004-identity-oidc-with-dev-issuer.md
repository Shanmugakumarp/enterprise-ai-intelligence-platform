# ADR-0004: OIDC token validation with a development issuer

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Identity provider"

## Context

The spec suggests Microsoft Entra ID or an existing enterprise identity provider. Neither is available to this project: there is no app registration and no IdP tenant. The backend must still derive user, tenant, and role from verified identity, never from request bodies (§8.3, §12.1), and the code should not need rewriting when a real IdP arrives.

## Decision

- The Node backend validates **OIDC access tokens**: signature against the issuer's JWKS, issuer, audience, and expiry, all configured by environment variables. Library: `jose`.
- A **development issuer** inside the Node backend (`AUTH_MODE=dev`) signs tokens for seeded users with a locally generated key and publishes its JWKS, so dev tokens pass through the same validation path as real ones.
- The token subject is looked up in `users` to get tenant and roles; an unknown subject is refused.
- The development issuer refuses to start unless `NODE_ENV=development`, or `AUTH_DEV_ALLOW_REMOTE=true` is set explicitly (only for the IP-restricted Azure deployment, ADR-0011), and it logs a warning when it does.
- The Angular app signs in through a dev login page listing seeded users, behind an auth-service interface an OIDC client can replace.
- Binding a real IdP (Entra ID or self-hosted Keycloak) is EAIP-080: point the issuer/JWKS configuration at it and swap the Angular auth service.

## Consequences

- Tenant and role enforcement is real and testable today; only the source of identity is fake.
- §12.1 "Authenticate users through the selected identity provider" is not met until EAIP-080 (recorded in ADR-0017).
- Anyone who can reach a dev-mode deployment can sign in as any seeded user; the Azure deployment therefore relies on an ingress IP allowlist.
- Node-to-Python service authentication is a separate mechanism, designed in EAIP-004.
