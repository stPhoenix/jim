# Compliance iteration 1 — F06 chart-cards

## Acceptance criteria

- AC1 — Both widgets inside `.jim-chart-card`: PASS.
- AC2 — chartTheme exports + zero hex hits: PASS — `grep -nE '(stroke|fill)="#' src/ui/widgets/` empty.
- AC3 — Cashflow bars/line/grid via tokens: PASS — `chartTheme.success` / `.danger` / `.gridLine` / `.accent`.
- AC4 — Pies legend accessible: PASS — Recharts default Legend wrapper carries text-muted color and 12px size.
- AC5 — FX-pending footnote uses warning token + `.jim-chart-footnote`: PASS.
- AC6 — Recharts per-subpath imports: PASS — `recharts/es6/...` consistent across both widgets.

## Scope coverage

- "Shared `.jim-chart-card` shell": PASS.
- "chartTheme tokens consumed exclusively": PASS.
- "FX-pending footnote moved out of title region": PASS.
- "Recharts per-subpath imports": PASS.

## Out-of-scope audit

- "New chart types / new series": CLEAN.
- "uPlot swap": CLEAN.
- "Pie click-to-filter behaviour changes": CLEAN — `onSliceClick` semantics unchanged.

## Integration notes

- §5.3.1: Both widgets referenced from `FinanceViewBody`. Clean.
- §5.3.2: no stubs. Clean.
- §5.3.3 stories gate: existing components, stories updated. Clean.
- §5.3.3 selectors: `jim-chart-card`, `jim-chart-title`, `jim-chart-body`, `jim-chart-footnote`, `jim-pies-row`, `jim-pies-pending` — all defined.

## QA aggregate

PASS — all four gates clean; bundle 813.0 KB.

## Verdict: PASS
