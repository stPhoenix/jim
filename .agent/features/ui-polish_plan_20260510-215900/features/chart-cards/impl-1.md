# Impl iteration 1 — F06 chart-cards

## Summary

Introduced shared `.jim-chart-card` shell consumed by both `CashflowWidget` and `Pies` (existing `.jim-cashflow-card` and `.jim-pie-card` now alias the base). Promoted chart title to a tokenised heading with letter-spacing. Moved FX-pending notice out of inline body text into a `.jim-chart-footnote` row beneath the chart body, with a `TriangleAlert` icon and warning token color. Extended `chartTheme` to expose `gridLine`, `tooltipBg`, `tooltipBorder`, `warning`, and a rebuilt `palette` derived entirely from F01 tokens / Obsidian theme vars (no hex literals). Cashflow + Pies tooltips now use the themed background + border + label color. Stories grew to 6 (Cashflow) and 7 (Pies) variants.

## Files touched

- `src/charts/chartTheme.ts` — rewritten: gridLine, tooltipBg, tooltipBorder, warning fields, palette from `--jim-color-*` + `--text-accent`/`--text-faint`.
- `src/styles.css` — `.jim-chart-card` base + `.jim-chart-title` + `.jim-chart-body` + `.jim-chart-footnote`; tokenised `.jim-pies-row` gap.
- `src/ui/widgets/CashflowWidget.tsx` — wrapped in `.jim-chart-card`; uses themed tooltip + grid + axes; footnote moved out.
- `src/ui/widgets/Pies.tsx` — same wrap, themed tooltips, footnote moved out.
- `src/ui/widgets/CashflowWidget.stories.tsx` — 6 variants.
- `src/ui/widgets/Pies.stories.tsx` — 7 variants.

## Tests added or updated

- None — pure UI; existing pieData/cashflowData tests untouched.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC6 spec mentions `recharts/lib/...` per-subpath imports. Codebase already uses `recharts/es6/...` which is the equivalent ESM subpath form. Kept as-is.

## Assumptions

- `chartTheme.gridLine` reading `--background-modifier-border` provides adequate contrast in both Obsidian themes.
- The `Legend wrapperStyle` color override is sufficient to make legends respect text-muted token.

## Open questions

- Pie hover-isolation: deferred per feature.md `### Out of scope` / open question.
