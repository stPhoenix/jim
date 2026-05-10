# F06 — Chart cards (Cashflow + Pies) polish

## Purpose

Give `CashflowWidget` and `Pies` a shared `.jim-chart-card` shell with title / body / legend / footnote, themed Recharts via tokens, and accessible swatches. See [context.md#fr-07](../../context.md). Today both widgets render bare divs with a small title; Recharts axes / tooltip / legend rely partly on defaults and partly on inline overrides that are not theme-aware.

## Scope

In scope:

- `src/ui/widgets/CashflowWidget.tsx`, `src/ui/widgets/Pies.tsx` — wrap each chart in a `.jim-chart-card` (title, body, optional `.jim-chart-footnote` for FX-pending notice).
- `src/charts/chartTheme.ts` — extend the existing module to expose tokens (axis color, grid color, tooltip background, legend text color, palette of pie swatches) all derived from `--jim-color-*` and Obsidian theme vars. Components consume only this module — no inline color literals.
- `Pies` legend renders with accessible swatch squares + name + value; swatch contrast against `--background-secondary` is ≥ 3:1 (manual eyedropper).
- `CashflowWidget` bars + line use tokens for fill, stroke, hover.
- FX-pending footnote moves from inline text under the chart title to a `.jim-chart-footnote` element below the chart body.
- Recharts components imported per-subpath (`recharts/lib/...`) — verify each `import` line; flag any root-barrel imports.

Out of scope:

- New chart types or new data series.
- Switching to uPlot (see [tech-stack.md § Open Decisions](../../../../standards/tech-stack.md) — defer).
- Pie click-to-filter behaviour changes.

## Acceptance criteria

1. Both widgets render inside `.jim-chart-card` with the same padding / radius / background tokens. — covers FR-07.
2. `chartTheme` exports `axis`, `grid`, `tooltip`, `legend`, `paletteCategorical`, `paletteIncomeExpense` and consumers import only these — `grep -nE '(stroke|fill)="#' src/ui/widgets/` returns zero hits. — covers FR-07.
3. Cashflow bars + line stroke + grid use `var(--jim-color-success)`, `var(--jim-color-danger)`, `var(--background-modifier-border)` via the theme module. — covers FR-07.
4. Pies legend renders with `<span aria-hidden>` swatch + `<span>` name + `<span>` value; reviewer can Tab past the chart without trapping focus. — covers FR-07.
5. FX-pending footnote: text "FX rates pending — totals approximate" rendered with `--jim-color-warning` foreground inside `.jim-chart-footnote`. — covers FR-07.
6. All Recharts imports use per-subpath form (`recharts/lib/chart/...`, `recharts/lib/component/...`, `recharts/lib/cartesian/...`). — covers FR-07, NFR-01.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- Anchors: [context.md#fr-07](../../context.md).

## Implementation notes

- Recharts subpath import rule + memo discipline: [code-style.md § Recharts](../../../../standards/code-style.md).
- Chart theme module's role + scope: [project-structure.md `src/charts/`](../../../../standards/project-structure.md).
- Tree-shaking rationale + bundle budget: [tech-stack.md § Bundle Budget](../../../../standards/tech-stack.md).
- Chart click handlers go through Zustand filter store, never own filter state inside the chart component: [code-style.md § Recharts + Zustand](../../../../standards/code-style.md).

## Open questions

- Whether to give pies a hover-isolation effect (slice darkens slightly on hover). Resolution: defer; default Recharts hover is acceptable for polish v1.
- Legend layout: horizontal under chart vs vertical right. Resolution: vertical right when card is wide (> 320 px body width), horizontal under at narrower widths.
