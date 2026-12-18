# ADR-0012: 30 curated evaluation cases

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Evaluation baseline"

## Context

The spec suggests 50 curated cases and makes "at least 50 evaluation cases" a §16 checklist item. The schedule cut reduces this to 30 (EAIP-057) to save time.

## Decision

- The baseline dataset has **30 human-reviewed cases** in `evals/datasets/`, covering every §11.2 category with at least two cases each.
- Cases follow the schema from EAIP-006 and are validated in CI.
- Every report states the dataset size and that it is below the spec's minimum.

## Consequences

- §16 "At least 50 evaluation cases" is not met (ADR-0017).
- Fewer cases per category means wider uncertainty: small differences between configurations are not evidence of improvement.
- Growing to 50 is additive: new cases in the same format, no code change.
