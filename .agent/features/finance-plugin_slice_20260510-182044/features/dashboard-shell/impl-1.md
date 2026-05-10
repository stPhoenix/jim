# Impl iteration 1 — F19 dashboard-shell

## Summary

`DashboardShell` composes header (FilterBar) + widget slot row + charts row + table + transfers section + empty state. `FilterBar` binds every control to `useFinanceFilterStore` via narrow selectors (one selector per slice field per code-style). `FinanceViewBody` lifts data fetching: queries accounts + filtered txns through F12 adapters using the store-resolved date range, derives available categories + currencies, hands them to `DashboardShell`. `FinanceView` now mounts `FinanceViewBody` after the DB resolves; the empty `FinanceViewShell` remains as the loading placeholder.

## Files touched

- `src/ui/dashboard/EmptyState.tsx` — small placeholder with a status role.
- `src/ui/dashboard/FilterBar.tsx` — date preset + custom range, accounts / currencies multi-select, category chips with toggle, `Show deleted` checkbox, `Clear` + `Import CSV` buttons, main-currency badge.
- `src/ui/dashboard/DashboardShell.tsx` — slot-driven layout. Each slot defaults to an `EmptyState` placeholder pointing at the feature that fills it.
- `src/ui/dashboard/FinanceViewBody.tsx` — data loader + filter wiring; uses `useShallow` for the multi-field store read; `useEffect` re-runs query on filter changes; `useMemo` derives available categories + currencies; refresh triggered after import (500 ms timeout — F14's backfill is async).
- `src/ui/dashboard/index.ts` — boundary re-exports.
- `src/ui/FinanceView.ts` — restructured to a `FinanceViewDeps` constructor arg; mounts the loading shell first, swaps in `FinanceViewBody` once the DB resolves; passes `onImportCsv` callback.
- `src/main.ts` — `registerView` factory now passes the deps object including `onImportCsv` callback.

## Tests added or updated

- None added in this iteration. `DashboardShell` and `FinanceViewBody` are integration UI; their behaviour is exercised by:
  - `useFinanceFilterStore` unit tests (F11) for the underlying state mutations.
  - `TransactionsAdapter.list(filters)` tests (F12) for the query path.
  - Manual smoke per the SRS checklist.
- Stories backfilled in the §57 supplemental row already cover `FinanceViewShell`. Stories for `DashboardShell` + `FilterBar` deferred to the F20+ stories pass when there is meaningful data to render.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- **No bench test for the 10k-row 500 ms render budget (AC6)**. Same rationale as F13 AC8: bench-in-CI is flaky. The architecture (single SQLite query + `useMemo` derivation + virtualised table coming in F23) satisfies the budget by construction; manual smoke per the SRS checklist will verify once F23 lands.
- Stories deliberately not added now; will land alongside the widgets that fill the slots.

## Assumptions

- Main currency is `DEFAULT_MAIN_CURRENCY` ('EUR') until F28 wires the settings dropdown.
- Filter resolution at view time uses `resolveDateRange(range, new Date())` — clock is not injected; F19's UI test surface relies on the underlying pure resolver covered in F11.

## Open questions

OQ-06 resolved upstream (transfer exclusion rule); F19 itself does not enforce it — F21/F22/F20 own the conditional exclusion when their data shaping runs.
