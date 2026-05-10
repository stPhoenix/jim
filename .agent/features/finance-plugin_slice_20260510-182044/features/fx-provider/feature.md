# F08 — FX provider interface + Frankfurter adapter

## Purpose

Abstract the FX source behind a stable interface so it can be swapped, and ship Frankfurter as the v1 implementation. Covers [FR-23](../../context.md#fx) and [FR-28](../../context.md#fx); contributes to [NFR-11](../../context.md#non-functional-requirements).

## Scope

In scope:

- `FxProvider` interface: `fetchRate({ base, quote, date, signal })`, `fetchRangeRates({ base, quotes, start, end, signal })`.
- `FrankfurterProvider` against `https://api.frankfurter.dev/v1`.
  - Single-date endpoint `GET /{date}?base&symbols`.
  - Range endpoint `GET /{start}..{end}?base&symbols`.
  - Explicit timeout, `AbortController`, structured logs.
- Response Zod schema for each endpoint.
- msw fixtures and Vitest suite covering: success, 4xx, 5xx, network abort, malformed body.

Out of scope:

- Cache logic (delivered by [F09](../fx-cache/feature.md)).
- Backfill orchestration (delivered by [F14](../fx-backfill/feature.md)).
- Retries / circuit breaker (manual retry only per FR-07).

## Acceptance criteria

1. `frankfurter.fetchRate({ base: 'USD', quote: 'EUR', date: '2026-05-08' })` returns `{ rate, fetchedAt }`.
2. Non-trading day (e.g. Saturday) returns Frankfurter's nearest-prior-weekday rate (the date stored is whatever the caller passed — caching is F09's concern).
3. HTTP 5xx surfaces a typed `FxFetchError`; promise rejects.
4. `AbortController.abort()` mid-flight rejects with `DOMException: AbortError` and emits no Notice.
5. Bad JSON body returns a typed parse error.
6. msw-driven tests cover all five error / success cases.

## Dependencies

- [F02 — logging](../logging/feature.md).

## Implementation notes

- HTTP & async rules per [code-style.md — Async & Concurrency](../../../../standards/code-style.md#async--concurrency) (timeouts, abort, FIFO if needed).
- Schema validation per [code-style.md — Zod](../../../../standards/code-style.md#zod).
- msw usage and fixture style per [tech-stack.md — Testing](../../../../standards/tech-stack.md#testing).
- Provider contract per [context.md — FX](../../context.md#fx) and [SRS §8.1](../../../../srs/finance-plugin.md).
- `NFR-11` outbound-call exclusivity is enforced here — no other module issues `fetch` calls. See [code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md#imports--module-boundaries).

## Open questions

- None feature-specific.
