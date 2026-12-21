# ADR-0021: Node request validation with Zod through Standard Schema

- **Status:** Accepted
- **Date:** 2026-12-21
- **Amends:** [ADR-0001](0001-node-runtime-and-framework.md) ("request validation uses DTOs at the controller boundary")

## Context

ADR-0001 put request validation in DTOs at the controller boundary without naming the mechanism; in NestJS that has usually meant `class-validator` decorators on DTO classes through `ValidationPipe`, which depends on emitted decorator metadata and two extra packages (`class-validator`, `class-transformer`). NestJS 12 adds `StandardSchemaValidationPipe`: `@Body({ schema })` validates against any [Standard Schema](https://standardschema.dev) library, with no classes or metadata. The EAIP-008 scaffold also needs a validation library for configuration at startup.

## Decision

- Request bodies, queries, and parameters are validated with **Zod** schemas through Nest's `StandardSchemaValidationPipe`, registered globally in `createApp()`. The schema is the DTO: its inferred type (`z.infer`) is the handler's parameter type.
- The pipe's `exceptionFactory` turns issues into `400 validation_failed` with `{field, message}` per issue (docs/api/README.md, "Errors"); rejected values never appear in the response.
- Configuration (`src/shared/config.ts`) uses the same library.
- `class-validator` and `class-transformer` are not added.

## Consequences

- One validation library for configuration and requests; schemas are plain values that tests and later shared contract code can import.
- Validation does not depend on `emitDecoratorMetadata`, so it behaves the same under `tsc` and under Vitest's transform.
- Nest's OpenAPI decorators (`@nestjs/swagger`) do not read Zod schemas; the hand-written files in `docs/api/` stay the contract, checked by contract tests (EAIP-014 onwards).
