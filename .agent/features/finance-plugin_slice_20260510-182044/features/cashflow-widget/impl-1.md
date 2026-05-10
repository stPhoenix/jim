# Impl iteration 1 — F22 cashflow-widget

## Summary

`shapeCashflow(input)` (pure) buckets txns by `YYYY-MM`, sums income/expense, computes `net = income - expense`, sorts ascending. Honours OQ-06 transfer exclusion. `CashflowWidget` (Recharts `ComposedChart` per-component import) renders income/expense bars + net line; empty buckets fall back to "No data for selected range" hint. `FinanceViewBody` shapes the buckets in the same data pass that builds pies and slots them into `cashflowWidget`.

## Files touched

- `src/charts/cashflowData.ts` — pure shaper.
- `src/ui/widgets/CashflowWidget.tsx` — composed chart wrapper.
- `src/ui/dashboard/FinanceViewBody.tsx` — extended snapshot + slot.

## Tests added or updated

- `tests/unit/charts/cashflowData.test.ts` — covers AC1+AC2 (month buckets + income/expense/net), AC3 (transfer exclusion both modes), AC4 (empty input), pending propagation.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC5 (24 mo × 10 k bench): not gated in CI (same rationale as F19/F13). Shape is O(n) over the input.

## Assumptions

- Months are derived from the txn date string (`slice(0, 7)`); no zero-fill for missing months in the range — the chart shows only months with data. If gap-filling is desired, `FinanceViewBody` can pre-pad based on `resolveDateRange` (follow-up).

## Open questions

OQ-07 resolved upstream — stay on Recharts.
