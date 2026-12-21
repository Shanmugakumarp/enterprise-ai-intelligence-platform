# ADR-0001: Node.js 26 LTS with NestJS

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Node.js framework"

## Context

The spec asks for the developer's existing Node.js framework and no framework migration. This is a new repository, so there is nothing to migrate from. The backend owns authentication, tenant context, role checks, uploads, conversations, approvals, and the gateway to the Python service (§4.1), laid out by feature (`backend-node/src/auth`, `documents`, `approvals`, … in §6).

Node.js release schedule on 2026-12-18 (nodejs/Release `schedule.json`): Node 26 has been Active LTS since 2026-10-28 and is supported until 2029-04-30; Node 24 entered maintenance on 2026-10-20. Angular 22 supports Node `^22.22.3 || ^24.15.0 || >=26.0.0`; NestJS 12 needs Node `>=20`.

## Decision

- Runtime: **Node.js 26 LTS** for the backend, the Angular toolchain, and CI.
- Framework: **NestJS** (12.x at the time of writing), one Nest module per §6 feature folder.
- Role and tenant checks are Nest guards; request validation uses DTOs at the controller boundary (Zod schemas, [ADR-0021](0021-node-request-validation.md)); the OpenAPI document from EAIP-004 is the contract the controllers must match.

## Consequences

- Feature modules map one-to-one onto the §6 folders, and guards give one place to enforce authentication, tenant scope, and roles.
- NestJS adds decorators and dependency injection on top of Express; contributors who know only Express need a short ramp-up.
- The development machine currently has Node 24; install Node 26 (e.g., via a version manager) before EAIP-008. A `.nvmrc`/`engines` pin lands with the scaffold.
