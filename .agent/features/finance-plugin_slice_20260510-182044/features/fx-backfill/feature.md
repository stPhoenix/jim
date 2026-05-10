# F14 — FX backfill on import

## Purpose

Bulk-fetch missing rates after a CSV import (or on demand from settings), populate the FX cache, and mark txns "rate pending" when fetches fail. Covers [FR-06](../../context.md#import) and [FR-07](../../context.md#import).

## Scope

In scope:

- `backfillFxRates(distinctPairs[], { signal }): BackfillReport` where `BackfillReport = { fetched, failed }`.
- Group missing pairs by `(base, quote)` then by contiguous date ranges; call `fxProvider.fetchRangeRates` with `start`, `end`, `quotes[]`.
- Persist successful rates in one transaction via `fx-cache.putCachedRates`.
- For pairs the provider could not return, leave the cache untouched and add the corresponding txn ids to a "rate pending" set used by the table badge.
- "Re-fetch missing FX rates" settings button (settings UI lives in [F28](../settings-tab/feature.md); the action lives here as a callable).
- Per-row "Retry FX" action on table rows flagged "rate pending".

Out of scope:

- Single-row conversion at view time (delivered by [F10](../fx-conversion/feature.md)).
- Currency-switch backfill orchestration (delivered by [F28](../settings-tab/feature.md), which calls `backfillFxRates` with a different distinct-pairs set).

## Acceptance criteria

1. After an import producing 50 distinct `(date, USD)` pairs missing for `EUR`, exactly one `fetchRangeRates` call is issued.
2. All returned rates are written in a single sql.js transaction.
3. Pairs the provider does not return remain absent from the cache; the corresponding txn ids appear in `BackfillReport.failed` and are exposed to the table.
4. `AbortController.abort()` halts an in-flight backfill cleanly; partial results already cached remain.
5. "Retry FX" on a single row issues a single-date provider call and clears the pending flag on success.

## Dependencies

- [F08 — fx-provider](../fx-provider/feature.md)
- [F09 — fx-cache](../fx-cache/feature.md)
- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F13 — csv-import](../csv-import/feature.md)
- [F02 — logging](../logging/feature.md)

## Implementation notes

- FIFO / queue and abort discipline per [code-style.md — Async & Concurrency](../../../../standards/code-style.md#async--concurrency).
- Range endpoint contract per [SRS §8.1](../../../../srs/finance-plugin.md).
- Error containment per [code-style.md — Error Handling](../../../../standards/code-style.md#error-handling) — backfill never throws to UI; failures are reported in the result.

## Open questions

- None feature-specific.
