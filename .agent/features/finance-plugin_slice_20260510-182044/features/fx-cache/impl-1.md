# Impl iteration 1 — F09 fx-cache

## Summary

`fx_rates(date, base, quote, rate, fetched_at)` table with composite PK (migration v3). `FxCache` exposes `get / put / putMany / missing`. `putMany` wraps inserts in a single `db.transaction(...)` so a 100-row backfill produces exactly one dirty/flush boundary. Weekend dates are stored opaquely against the requested date — caching layer never re-derives.

## Files touched

- `src/fx/cacheTypes.ts` — `CachedRate`, `RateKey`, `CachedRateLookup`.
- `src/fx/cacheMigration.ts` — `FX_RATES_MIGRATION` (version 3) with composite PK.
- `src/fx/fxCache.ts` — `FxCache` class. Upsert via SQLite `ON CONFLICT … DO UPDATE`.
- `src/fx/index.ts` — boundary re-exports add cache.
- `src/db/migrations.ts` — registers v3.

## Tests added or updated

- `tests/unit/fx/fxCache.test.ts` — covers AC1 (round-trip), AC2 (single-transaction batch via `isDirty` flip), AC3 (overwrite via PK), AC4 (Saturday key + Friday rate), AC5 (`missing` filter), plus empty-list no-op.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- `missing(...)` is implemented client-side (one `get` per request). For ≤ a few hundred requests this is fast; if a backfill ever exceeds 10 k pairs we'd switch to a single `WHERE (date,base,quote) IN (…)` query. Documented as a follow-up.

## Assumptions

- `fetched_at` defaults to `clock().toISOString()` when caller doesn't supply one — keeps F14's batch insert ergonomic.

## Open questions

None.
