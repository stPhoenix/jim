# Impl iteration 1 — F21 pies

## Summary

Three Recharts pies (expense-vs-income, expense-by-category, income-by-category). Pure data shaping in `src/charts/pieData.ts` honours the OQ-06 transfer-exclusion rule: `accountFilterActive=false` excludes paired/orphan transfers; `=true` keeps them. Click on a category slice toggles it in the filter store. Colors flow from `chartTheme` (CSS-var tokens, no hex literals in chart code). `FinanceViewBody` builds a per-row FX cache once per query (txn id → mainAmount), feeds the three shapers, and slots `<Pies>` into the dashboard.

## Files touched

- `src/charts/chartTheme.ts` — `ChartTheme` token object resolved via Obsidian CSS vars; `colorForCategory(name)` deterministic palette pick.
- `src/charts/pieData.ts` — pure shapers + `PieDataInput` shape; transfer exclusion respects `accountFilterActive`.
- `src/ui/widgets/Pies.tsx` — three `<PieCard>` components inside a `Pies` shell. Recharts imported via per-component `recharts/es6/...` subpaths (typed via `src/types/recharts.d.ts` shim). `tooltipFormatter` defined module-scope to keep re-renders cheap.
- `src/types/recharts.d.ts` — declares the per-subpath modules so TS can resolve them while esbuild keeps tree-shake.
- `src/ui/dashboard/FinanceViewBody.tsx` — extends data load to compute `transferStatusByTxnId` + per-pie shapes; passes via `slots.pies`.
- `package.json` — adds `recharts` dep.

## Tests added or updated

- `tests/unit/charts/pieData.test.ts` — covers AC1 (basic split), AC2 with both `accountFilterActive` modes, ratePending propagation, expense / income category split + same-category aggregation.
- AC3/AC4 (click toggles category) verified by reading `Pies.tsx:35` (calls `toggleCategory`); behaviour exercised via F11 store unit tests.
- AC5 (memoization) `Pies` is `React.memo`; props derived inside `useMemo` snapshot — re-render gated by snapshot identity.
- AC6 (no hex literals in chart code) verified by inspection: chart files import only `chartTheme` / `colorForCategory`.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Per-component imports use `recharts/es6/...` paths (per [recharts docs](https://recharts.org/en-US/api)) rather than the older `recharts/lib/...` quoted in tech-stack.md. Same tree-shake effect.
- Bundle now **699.4 KB** (was 326.9 KB) — d3 dependencies of Recharts dominate. Still 324 KB under the 1 024 KB budget; revisit only if we approach the limit.

## Assumptions

- The chart theme CSS vars resolve at runtime via Obsidian's renderer; tests rely on default fallback hex strings encoded in `var(--name, fallback)`.

## Open questions

None.
