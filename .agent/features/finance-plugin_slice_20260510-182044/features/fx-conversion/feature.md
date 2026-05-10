# F10 — FX conversion service

## Purpose

Provide `convert(amount, from, to, date)` with the cache-first / provider-fallback / `RatePending` decision tree. Pure decision logic over injected adapters. Covers [FR-25](../../context.md#fx); contributes to [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- `convert(amount, from, to, date): RateResult` where `RateResult = { kind: 'ok', amount } | { kind: 'pending' }`.
- `from === to` short-circuits to `{ ok, amount }`.
- Cache lookup (F09) → return on hit.
- On miss, single-shot provider call (F08); on success, write-through to cache then return.
- On provider failure, return `{ kind: 'pending' }`; never throws to UI.
- Vitest tests covering same-currency, cache hit, cache-miss-then-fetch-success, fetch-failure-pending.

Out of scope:

- Batch backfill (delivered by [F14](../fx-backfill/feature.md), which calls `getCachedRate` + `putCachedRates` directly).
- Number formatting / display (delivered by [F18](../locale-formatting/feature.md)).

## Acceptance criteria

1. `convert(100, 'USD', 'USD', '2026-05-08')` returns `{ kind: 'ok', amount: 100 }` without touching cache.
2. With cache populated `(USD→EUR, 0.92)`, `convert(100, 'USD', 'EUR', date)` returns `{ kind: 'ok', amount: 92 }`.
3. With cache empty and provider returning `0.92`, the call returns `{ kind: 'ok', amount: 92 }` and a subsequent call hits the cache (one provider call total).
4. With cache empty and provider failing, returns `{ kind: 'pending' }`; the underlying error is logged but not surfaced.
5. Pure-logic Vitest coverage ≥ 80 %.

## Dependencies

- [F09 — fx-cache](../fx-cache/feature.md).
- [F08 — fx-provider](../fx-provider/feature.md).

## Implementation notes

- Result-type pattern per [code-style.md — Error Handling](../../../../standards/code-style.md#error-handling).
- DI / module-boundary rules per [code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md#imports--module-boundaries).
- Test conventions per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).

## Open questions

- None feature-specific.
