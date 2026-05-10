# F09 — FX rate cache

## Purpose

Persistent `fx_rates` table plus lookup helpers that absorb the weekend / non-trading-day rule. Source of truth for rates between provider calls. Covers [FR-24](../../context.md#fx) and [FR-26](../../context.md#fx).

## Scope

In scope:

- Migration adding `fx_rates(date, base, quote, rate, fetched_at, PRIMARY KEY(date, base, quote))`.
- `getCachedRate({ base, quote, date })` returning `{ rate, fetchedAt } | null`.
- `putCachedRate(entry)` upserting one row.
- `putCachedRates(entries[])` batch upsert in a transaction.
- `missingRatePairs(distinctRequests[])` returning the subset not yet in cache.

Out of scope:

- Provider calls (delivered by [F08](../fx-provider/feature.md)).
- Conversion (delivered by [F10](../fx-conversion/feature.md)).
- Backfill orchestration (delivered by [F14](../fx-backfill/feature.md)).

## Acceptance criteria

1. `putCachedRate({date:'2026-05-08', base:'USD', quote:'EUR', rate:0.92})` then `getCachedRate(...)` returns the same rate.
2. `putCachedRates(...)` uses `BEGIN`/`COMMIT` and writes 100 rows in one transaction (verified by single `dirty` flag flip).
3. Per-key uniqueness enforced by `PRIMARY KEY(date, base, quote)` — re-insert overwrites.
4. Weekend dates can be stored as-is against the requested date even if the underlying provider returned the prior weekday's rate.
5. `missingRatePairs([(d1,USD),(d2,USD)])` filters out pairs already in cache.

## Dependencies

- [F03 — persistence](../persistence/feature.md).
- [F08 — fx-provider](../fx-provider/feature.md) (consumer of the missing-pairs result; actual call belongs to F14).

## Implementation notes

- Prepared-statement and transaction rules per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite).
- Caching rationale per [SRS §5.4](../../../../srs/finance-plugin.md) and [context.md — FX](../../context.md#fx).
- DRY note: cache key `(date, base, quote)` is reused across F10/F14 — hold it as a single typed shape declared here.

## Open questions

- None feature-specific.
