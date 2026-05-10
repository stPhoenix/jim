# F19 — Dashboard shell + filter bar — UI

## Layout

```
.jim-root .jim-finance-root
┌──────────────────────────────────────────────────────────────────────────┐
│ Header                                                                   │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ [Date: Last 12 months ▾] [from .. to]                                │ │
│ │ Categories: [Groceries ✕][Salary ✕]   Accounts: [All ▾]              │ │
│ │ Currencies: [USD ✕]                   ☐ Include deleted               │ │
│ │ [Clear filters]                                  [⤓ Import CSV]      │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
│ Widgets row                                                              │
│ ┌────────────────────────┬────────────────────────────────────────────┐  │
│ │ Balance (F20)          │ Cashflow (F22)                             │  │
│ └────────────────────────┴────────────────────────────────────────────┘  │
│ Charts row                                                               │
│ ┌────────────┬───────────────────┬───────────────────────────────────┐   │
│ │ Inc vs Exp │ Expense by cat    │ Income by cat                     │   │
│ │ pie (F21)  │ pie (F21)         │ pie (F21)                         │   │
│ └────────────┴───────────────────┴───────────────────────────────────┘   │
│ Transfers (F25)                                                          │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ table of paired/orphan/invalid                                       │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
│ Table (F23)                                                              │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ date | account | category | description | amount | currency | main   │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘

Empty state
┌───────────────────────────────────┐
│ No transactions match filters.    │
│ [Clear filters]   [Import CSV]    │
└───────────────────────────────────┘
```

## State machine

```
[mounted:loading-db] --db ready, no txns--> [empty-no-data]
[mounted:loading-db] --db ready, txns exist--> [populated]
[populated] --filter change--> [populated:filtering]
[populated:filtering] --derive complete--> [populated]
[populated] --filters yield 0 rows--> [empty-no-match]
[empty-no-match] --filter change yields rows--> [populated]
[empty-no-data] --import success--> [populated]
```

## Event flow

1. `FinanceView.onOpen` mounts React root and renders shell.
2. Shell calls `getFinanceDb()` lazily; while pending, shows skeleton.
3. Filter bar reads from `useFinanceFilterStore` with narrow selectors.
4. Any control change calls a store action; the change ripples through widget memos.
5. Children that derive nothing render empty-state placeholders.

## Component mapping

| Block               | Implementation                                    | Source                                                                                    |
| ------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Layout              | Tailwind grid under `.jim-finance-root`           | [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian) |
| Filter bar controls | Custom React composites over `lucide-react` icons | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)                  |
| Date range picker   | Custom popover backed by `date-fns`               | same                                                                                      |
| Multi-selects       | Custom chip multi-select                          | same                                                                                      |
| Empty state         | React component                                   | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)                  |

## Storybook

| component                            | story file                    | variants                                                                                                   | mocks                                                                    |
| ------------------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `src/ui/finance/DashboardShell.tsx`  | `DashboardShell.stories.tsx`  | `mounted-loading-db`, `populated`, `empty-no-data`, `empty-no-match`                                       | fake `getFinanceDb` returning canned datasets in `__stories__/mocks/db/` |
| `src/ui/finance/FilterBar.tsx`       | `FilterBar.stories.tsx`       | `idle-default`, `populated-filtering` (active chips), `populated` (post-derive), custom-range-open variant | fake filter store via Zustand `create` injection                         |
| `src/ui/finance/EmptyState.tsx`      | `EmptyState.stories.tsx`      | `empty-no-data`, `empty-no-match`                                                                          | none                                                                     |
| `src/ui/finance/DateRangePicker.tsx` | `DateRangePicker.stories.tsx` | preset variants for each preset, `custom` open                                                             | `vi.useFakeTimers` with fixed 2026-05-10                                 |

Stories use the Obsidian theme decorator. Add a `filter-store-mock` decorator that creates an isolated Zustand store per story so state does not leak across stories.

## Back-link

[← feature.md](./feature.md)
