# F21 — Three pie charts

## Purpose

Render the three Recharts pies (expense vs income, expense by category, income by category) and wire click-to-filter into the Zustand filter store. Transfers excluded by default. Covers [FR-34](../../context.md#transfers) (pies side) and [FR-41](../../context.md#filters).

## Scope

In scope:

- Three React components, each wrapping a single Recharts `PieChart` imported from `recharts/lib/chart/PieChart`.
- Inputs: pre-aggregated series from a memoized derivation hook that:
  1. Reads txns shaped by filters from store.
  2. Excludes paired and orphan transfers using [F16 transferStatusByTxnId](../transfer-pairing/feature.md) **only when `filterStore.accounts.length === 0`** (all-accounts view). When one or more accounts are filtered, transfers are retained (they affect single-account flow per OQ-06 resolution).
  3. Converts to main currency via [F10 convert](../fx-conversion/feature.md), respecting `RatePending`.
- Click handler dispatches `toggleCategory` on the filter store.
- Account/category colors via `chartTheme` module that resolves Obsidian CSS vars.
- Empty state delegated to [F19](../dashboard-shell/feature.md).

Out of scope:

- Cashflow widget ([F22](../cashflow-widget/feature.md)).
- Tooltip customisation beyond default formatters.

## Acceptance criteria

1. Expense vs income pie shows two slices summed in main currency for the active range.
2. Expense by category pie excludes positive amounts; income by category pie excludes negative amounts. With `accounts[]` empty, both also exclude transfers; with one or more accounts selected, transfers involving those accounts are included.
3. Clicking a category slice in the expense-by-category pie toggles that category in `useFinanceFilterStore.categories`.
4. Subsequent clicks on the same category remove it.
5. Memoized series do not recompute when an unrelated filter slice changes (verified by render counter test).
6. All chart colors come from `chartTheme`; no hex literals in chart code.

## Dependencies

- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F11 — filter-store](../filter-store/feature.md)
- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F16 — transfer-pairing](../transfer-pairing/feature.md)
- [F18 — locale-formatting](../locale-formatting/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md)

## Implementation notes

- Recharts per-component imports and memoization rules per [code-style.md — Recharts](../../../../standards/code-style.md#recharts).
- Filter dispatch pattern per [code-style.md — Recharts](../../../../standards/code-style.md#recharts) ("All click handlers go through the Zustand filter store").
- Theme tokens per [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian).

## Open questions

- None feature-specific.
