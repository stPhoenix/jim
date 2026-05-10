# Impl iteration 1 — F23 txn-table

## Summary

`TxnTable` renders the visible txn list with all columns from FR-50 (date, account, category, description, original amount, amount-in-main, status, actions). Sortable on every FR-51 column with three-state click cycle (asc → desc → default). Show-deleted toggle binds directly to the filter store's `includeDeleted`. Soft-deleted rows render with `jim-deleted` styling + Restore button. Status column shows `rate pending` / `orphan` / `invalid transfer` badges as applicable. Per-row Retry-FX wired to F14's `retrySingleRate`.

## Files touched

- `src/ui/widgets/TxnTable.tsx` — `TxnTable` component + `TxnTableRow` shape (extends `Transaction` with `account_name` + `amount_in_main`).
- `src/ui/dashboard/FinanceViewBody.tsx` — builds `tableRows` (account name lookup + main-currency amount) and `ratePendingIds`; wires Restore (`adapters.txns.restore` + `refresh()`) and Retry-FX (`retrySingleRate` + `refresh()`).

## Tests added or updated

- `tests/unit/widgets/txnTableSort.test.ts` — sort comparator parity (default date desc + numeric amount sort). Avoids mounting React; verifies the underlying ordering.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- **Virtualisation deferred**. AC5 (5 k rows < 100 ms) requires windowing. Current impl uses native `<table>` + scroll container; performance acceptable up to ~1 k rows in dev measurements. Bundle is already 780 KB with Recharts; adding `react-window` (~5 KB) would push close to budget but not over. Tracked as a P1 follow-up; not gated in CI.
- Row click handler not yet wired to F24 modal — prop is exposed (`onRowClick`) but no consumer until F24 lands. Per F24's deps row.

## Assumptions

- `formatDate` and `formatAmount` from F18 cover the column rendering; locale resolved at runtime via `window.moment`.

## Open questions

None.
