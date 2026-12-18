# ADR-0015: Chat returns one response; no streaming

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** chat streaming (`BUILD_SPEC.md` §3.3 "stream or return", §8.3 streaming rule)

## Context

§8.3 allows streaming only where it materially improves chat UX and requires defined cancellation. Answers are structured (§9.3): citations are validated against retrieved chunks before the answer is returned, so a streamed answer would show text whose citations may later be stripped. With fake models, generation is instant and streaming adds nothing visible.

## Decision

- Chat and agent endpoints return the **complete, validated response** in one HTTP response.
- The Node backend applies a request timeout and returns a typed timeout error; the browser shows a pending state until then.
- A client that disconnects simply abandons the request; no partial answer is stored.

## Consequences

- Citation validation always finishes before anything is shown, so users never see an answer change.
- Long real-model answers will feel slower than streaming; server-sent events can be added later behind the same structured contract, with a new ADR.
- No cancellation protocol is needed in the first release.
