# Impl iteration 1 — F15 balance-computation

## Summary

Pure async `computeBalance({ accountId?, asOf, mainCurrency, openingBalances, txns, convert })` returning `{ balance, ratePending }`. Sums opening balances (`date <= asOf`) + non-deleted txns (`date <= asOf`) all converted via the row's date. Pending FX flips `ratePending` and excludes that row. `computeAggregateBalance(...)` filters by a `nonArchivedAccountIds` set then delegates.

## Files touched

- `src/balance/computeBalance.ts` — both functions.
- `src/balance/index.ts` — re-exports.

## Tests added or updated

- `tests/unit/balance/computeBalance.test.ts` — covers AC1 (basic sum), AC2 (per-row date FX), AC3 (pending row), AC4 (soft-delete exclusion), AC5 (aggregate filter), plus asOf cutoff.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

None.

## Assumptions

- Caller pre-fetches openingBalances + txns; the function does no I/O. Per F11 + F19 design, the dashboard widget owns the `useMemo`-guarded query.

## Open questions

OQ-01 / OQ-04 pre-resolved upstream; opening balances accept any currency and are converted per-entry.
