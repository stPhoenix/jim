# F06 — UI: Chart cards (Cashflow + Pies)

## Layout

```
+----------------------------------------------------+
| .jim-chart-card                                    |
|----------------------------------------------------|
| Cashflow (last 6 months)                           |  ← title
|----------------------------------------------------|
| [ResponsiveContainer]                              |
|   - bars: income (success), expense (danger)       |
|   - line: net (accent)                             |
|----------------------------------------------------|
| .jim-chart-footnote   ⚠ FX rates pending           |  ← optional
+----------------------------------------------------+

+--------------------------+  +--------------------------+  +--------------------------+
| Expense vs Income        |  | Expense by category      |  | Income by category       |
|--------------------------|  |--------------------------|  |--------------------------|
| [pie]   [legend]         |  | [pie]   [legend]         |  | [pie]   [legend]         |
|--------------------------|  |--------------------------|  |--------------------------|
| ⚠ FX pending (optional)  |  | ⚠ FX pending (optional)  |  | ⚠ FX pending (optional)  |
+--------------------------+  +--------------------------+  +--------------------------+
```

## State machine

```mermaid
stateDiagram-v2
  [*] --> empty
  empty --> populated: data ready
  populated --> fx_pending: any bucket has FX-pending leg
  fx_pending --> populated: backfill complete
  populated --> hovered: user hovers chart
  hovered --> populated: cursor leaves
```

## Event flow

1. Parent passes shaped series (already shaped per [code-style.md § Recharts](../../../../standards/code-style.md)).
2. `CashflowWidget` / `Pies` render `.jim-chart-card` shell + Recharts inside.
3. User hovers — Recharts emits tooltip; tooltip styled via `chartTheme.tooltip`.
4. (Pies) User clicks slice → `onSliceClick` prop → parent dispatches to filter store.
5. If `ratePending`, `.jim-chart-footnote` renders below the chart body.

## Component mapping

- [`CashflowWidget`](../../../../../src/ui/widgets/CashflowWidget.tsx).
- [`Pies`](../../../../../src/ui/widgets/Pies.tsx).
- [`charts/chartTheme`](../../../../../src/charts) — extend the existing module; no new file.

## Storybook

| component        | story file                                  | variants                                                                                                                             | mocks                                            |
| ---------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `CashflowWidget` | `src/ui/widgets/CashflowWidget.stories.tsx` | cashflow:populated, cashflow:fx-pending, cashflow:empty, cashflow:single-month, cashflow:24-months, cashflow:narrow-viewport         | inline `buckets` array (already present pattern) |
| `Pies`           | `src/ui/widgets/Pies.stories.tsx`           | pies:populated, pies:fx-pending, pies:empty-all, pies:expense-only, pies:income-only, pies:long-category-names, pies:narrow-viewport | inline series arrays                             |

Every state in State machine: empty→cashflow:empty + pies:empty-all; populated→cashflow:populated + pies:populated; fx_pending→cashflow:fx-pending + pies:fx-pending. `hovered` is not a discrete story — handled by Recharts default behaviour and verified manually.

Decorator: shared `.jim-root` from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx); F02's `jimTheme` global exercises light/dark; viewport globals exercise sidebar / narrow / wide.

## Back-link

- [./feature.md](./feature.md)
