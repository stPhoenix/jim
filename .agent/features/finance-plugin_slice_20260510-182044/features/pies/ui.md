# F21 — Three pie charts — UI

## Layout

```
Charts row
┌───────────────┬────────────────────┬────────────────────┐
│ Income vs     │ Expense by         │ Income by          │
│ Expense       │ category           │ category           │
│   ◔           │   ◔                │   ◔                │
│ legend        │ legend             │ legend             │
└───────────────┴────────────────────┴────────────────────┘

Active filter (Groceries highlighted)
┌────────────────────┐
│ Expense by category │
│   (Groceries slice  │
│    saturated;       │
│    others muted)    │
│ legend [Groceries●] │
└────────────────────┘
```

## State machine

```
[mounted:computing-series] --series ready--> [populated]
[populated] --click slice--> [populated:filter-toggling]
[populated:filter-toggling] --store updated--> [populated]
[populated] --filter change--> [populated:computing-series]
[populated:computing-series] --no rows--> [empty]
[empty] --filter change yields rows--> [populated]
```

## Event flow

1. Hook `usePieSeries(kind)` derives series from filtered txns.
2. Recharts renders pie with `cells` colored from `chartTheme`.
3. User clicks a slice → `onClick(payload)` reads the category and dispatches `toggleCategory`.
4. Store update re-runs the hook; active categories render at saturated alpha, others at muted alpha.

## Component mapping

| Block      | Implementation                                               | Source                                                                                    |
| ---------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| PieChart   | `recharts/lib/chart/PieChart`                                | [code-style.md — Recharts](../../../../standards/code-style.md#recharts)                  |
| Tooltip    | `recharts/lib/component/Tooltip` with module-scope formatter | same                                                                                      |
| Legend     | `recharts/lib/component/Legend`                              | same                                                                                      |
| chartTheme | Module reading Obsidian CSS vars                             | [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian) |

## Storybook

| component                                 | story file                         | variants                                                               | mocks                                                 |
| ----------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------- |
| `src/ui/finance/PieIncomeVsExpense.tsx`   | `PieIncomeVsExpense.stories.tsx`   | `mounted-computing`, `populated`, `populated-filter-toggling`, `empty` | canned series fixtures in `__stories__/mocks/series/` |
| `src/ui/finance/PieExpenseByCategory.tsx` | `PieExpenseByCategory.stories.tsx` | `populated`, `populated-with-active-filter`, `empty`                   | canned fixtures                                       |
| `src/ui/finance/PieIncomeByCategory.tsx`  | `PieIncomeByCategory.stories.tsx`  | `populated`, `empty`                                                   | canned fixtures                                       |
| `src/ui/finance/chartTheme.ts`            | `ChartTheme.stories.tsx`           | `light`, `dark` (decorator-driven)                                     | none                                                  |

Stories use the Obsidian theme decorator. Add a `theme-toggle` decorator that flips `body[data-theme]` so light / dark variants render in the same story file. Reuse `filter-store-mock` from [F19](../dashboard-shell/ui.md) so click-to-filter actions are observable in story state.

## Back-link

[← feature.md](./feature.md)
