# Impl iteration 1 — F11 filter-store

## Summary

Zustand `useFinanceFilterStore` slice with `dateRange / categories / accounts / currencies / includeDeleted`. Pure `resolveDateRange(range, today)` resolves the six presets to ISO date strings via date-fns. All actions mutate via the store factory; defaults centralised in `DEFAULT_FILTER_STATE`.

## Files touched

- `src/state/dateRange.ts` — `DateRangePreset`, `DateRange`, `ResolvedDateRange`, `resolveDateRange()`.
- `src/state/financeFilterStore.ts` — store factory + actions + `DEFAULT_FILTER_STATE`.
- `src/state/index.ts` — boundary re-exports.
- `package.json` — adds `zustand` dep.

## Tests added or updated

- `tests/unit/state/dateRange.test.ts` — covers all 6 presets with a fixed `today = 2026-05-10`.
- `tests/unit/state/financeFilterStore.test.ts` — covers AC1 (defaults), AC2 (toggleCategory add/remove), AC3 (setDateRange), AC4 (clearFilters resets all 5), plus independent setters.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC5 (`useShallow` reference stability) is a runtime-React concern verified manually when widgets land; the store factory exposes the standard Zustand API so consumers can use `useShallow` per code-style. Not gated by AC1–AC4 unit tests.

## Assumptions

- date-fns v4 supports per-function imports (true; ESM tree-shake works).

## Open questions

OQ-06 (transfers section scope) is a downstream concern — F11 stays preset-agnostic.
