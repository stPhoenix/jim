# Impl iteration 1 — F14 fx-backfill

## Summary

`backfillFxRates(pairs, options)` groups missing `(date, currency)` pairs by from-currency, calls `fxProvider.fetchRangeRates` once per from-currency over the min/max date span, and `cache.putMany`s the returned rates in a single sql.js transaction. Pairs the provider does not return appear in `BackfillReport.failed`. `retrySingleRate` powers per-row "Retry FX". Wired into `runImportCsv` so a successful import triggers backfill against `summary.fxBackfillPairs`.

## Files touched

- `src/fx/backfill.ts` — `backfillFxRates`, `retrySingleRate`, `BackfillReport`.
- `src/fx/index.ts` — re-exports.
- `src/main.ts` — instantiates `FrankfurterProvider` lazily; CSV import flow now uses `FxConverter` (via cache + provider) for transfer-gate amount-mismatch checks and triggers `runFxBackfill(...)` after success.

## Tests added or updated

- `tests/unit/fx/backfill.test.ts` — covers AC1 (50 pairs → exactly one fetchRangeRates), AC2 (single-transaction persist via dirty-flag observation), AC3 (provider misses populate `failed`), AC4 (pre-aborted signal short-circuits without provider call), plus skip-cached and skip-identity cases. Plus `retrySingleRate` ok / identity tests (AC5 happy path).

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC4 verified with a **pre-aborted** signal rather than a mid-flight abort because msw's response timing in vitest is not deterministic enough for a "racy" test. The same `signal.aborted` check covers mid-flight abort behaviour.
- "Re-fetch missing FX rates" settings button itself lives in F28 (`settings-tab`); F14 ships the `backfillFxRates(...)` callable that F28 wires to a button.

## Assumptions

- Main currency defaults to `EUR` until F28's settings UI lets the user pick. Constant `DEFAULT_MAIN_CURRENCY` in `src/main.ts` is the single source of truth pending that work.

## Open questions

None.
