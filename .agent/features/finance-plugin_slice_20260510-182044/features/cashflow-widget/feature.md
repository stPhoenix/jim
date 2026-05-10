# F22 — Cashflow widget

## Purpose

Composed bar+line chart showing income / expense per month and net (income − expense), all in main currency. Transfers excluded. Covers [FR-47](../../context.md#dashboard) and [FR-34](../../context.md#transfers) (cashflow side).

## Scope

In scope:

- One Recharts `ComposedChart` (per-component import) with grouped bars (income, expense) + overlaid line (net).
- Months on x-axis, derived from filter `dateRange`.
- Transfers excluded by `transferStatusByTxnId` from [F16](../transfer-pairing/feature.md) **only when `filterStore.accounts.length === 0`** (all-accounts view); included when specific accounts are selected (OQ-06 resolution).
- Pre-aggregation hook outside the chart component; chart is `React.memo`-wrapped.
- Empty / pending states surface a hint, not a broken chart.

Out of scope:

- Drill-down to month → table filter (defer; not in current FRs).

## Acceptance criteria

1. With six months of data, the x-axis renders six month ticks.
2. Income bars sum positive amounts in main currency; expense bars sum absolute values of negative amounts; net line = income − expense.
3. With `accounts[]` empty, transfers are excluded from bars and net line; with specific accounts filtered, transfers involving those accounts are included.
4. Empty state shows "No data for selected range" instead of a broken chart.
5. With 24 months × 10 k txns, render time stays within [NFR-02](../../context.md#non-functional-requirements) budget; otherwise document the breach for [open decision in tech-stack.md](../../../../standards/tech-stack.md).

## Dependencies

- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F16 — transfer-pairing](../transfer-pairing/feature.md)
- [F18 — locale-formatting](../locale-formatting/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md)

## Implementation notes

- Recharts per-component imports and memoization rules per [code-style.md — Recharts](../../../../standards/code-style.md#recharts).
- Theme tokens per [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian).
- OQ-07 resolved → stay on Recharts; if NFR-03 budget breaches at 24 mo × 10 k txns, optimise within Recharts (downsampling, virtualised x-axis) before considering a swap.

## Open questions

- None feature-specific.
