# Compliance iteration 1 — F09 fx-cache

## Acceptance criteria

- AC1 (`put` then `get` returns same rate): PASS — `tests/unit/fx/fxCache.test.ts:48`.
- AC2 (`putMany` uses BEGIN/COMMIT; 100 rows = single dirty flip): PASS — `tests/unit/fx/fxCache.test.ts:60`. `FxCache.putMany` wraps inserts in `db.transaction` (`src/fx/fxCache.ts:38`); `FinanceDb.transaction` issues a single `markDirty()` after COMMIT (`src/db/financeDb.ts:84`).
- AC3 (PK uniqueness; re-insert overwrites): PASS — `tests/unit/fx/fxCache.test.ts:78`. `ON CONFLICT … DO UPDATE` clause in `src/fx/fxCache.ts:30`.
- AC4 (weekend stored as-is): PASS — `tests/unit/fx/fxCache.test.ts:86`.
- AC5 (`missing` filters cached pairs): PASS — `tests/unit/fx/fxCache.test.ts:94`.

## Scope coverage

- In scope migration with composite PK: PASS — `src/fx/cacheMigration.ts`.
- In scope `getCachedRate`: PASS — `FxCache.get`.
- In scope `putCachedRate`: PASS — `FxCache.put`.
- In scope `putCachedRates` batch in transaction: PASS — `FxCache.putMany`.
- In scope `missingRatePairs`: PASS — `FxCache.missing`.

## Out-of-scope audit

- Provider calls / conversion / backfill: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FX_RATES_MIGRATION` reaches main via `MIGRATIONS`. `FxCache` awaits F10/F14 callers. Warning per §5.3.1 only; no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
