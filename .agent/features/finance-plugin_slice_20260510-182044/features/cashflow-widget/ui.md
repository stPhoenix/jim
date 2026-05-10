# F22 — Cashflow widget — UI

## Layout

```
┌────────────────────────────────────────────────────────────────────┐
│ Cashflow                                                           │
│                                                                    │
│   ▬▬                ▬▬                                              │
│   ▬▬   ▬▬          ▬▬     ▬▬                                       │
│   ▬▬   ▬▬   ▬▬     ▬▬     ▬▬   ▬▬                                  │
│   ▬▬   ▬▬   ▬▬     ▬▬     ▬▬   ▬▬       (income bars)              │
│  ─────────────────────────────────────────────  net line (─)       │
│   ▬▬   ▬▬   ▬▬     ▬▬     ▬▬   ▬▬       (expense bars)             │
│                                                                    │
│   Dec  Jan  Feb  Mar  Apr  May                                     │
└────────────────────────────────────────────────────────────────────┘
```

## State machine

```
[mounted:computing-series] --series ready--> [populated]
[populated] --filter change--> [populated:computing-series]
[populated:computing-series] --result empty--> [empty]
[empty] --filter change yields rows--> [populated]
[populated] --rate pending in window--> [populated-with-pending-hint]
```

## Event flow

1. Hook derives `monthlySeries[]` (income, expense, net per month) from filtered txns minus transfers.
2. Chart renders three series; `ResponsiveContainer` handles sizing.
3. Tooltip formatter (module-scope) shows main-currency values on hover.

## Component mapping

| Block               | Implementation                               | Source                                                                   |
| ------------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
| ComposedChart       | `recharts/lib/chart/ComposedChart`           | [code-style.md — Recharts](../../../../standards/code-style.md#recharts) |
| Bars                | `recharts/lib/cartesian/Bar`                 | same                                                                     |
| Line                | `recharts/lib/cartesian/Line`                | same                                                                     |
| ResponsiveContainer | `recharts/lib/component/ResponsiveContainer` | same                                                                     |

## Storybook

| component                              | story file                             | variants                                                                                                            | mocks                                                          |
| -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `src/ui/finance/CashflowWidget.tsx`    | `CashflowWidget.stories.tsx`           | `mounted-computing`, `populated-six-months`, `populated-twenty-four-months`, `populated-with-pending-hint`, `empty` | canned `monthlySeries` fixtures in `__stories__/mocks/series/` |
| `src/ui/finance/cashflowFormatters.ts` | `CashflowFormatters.stories.tsx` (MDX) | examples table for tooltip / axis formatters                                                                        | none                                                           |

Stories use the Obsidian theme decorator. Reuse the `theme-toggle` decorator from [F21](../pies/ui.md) to verify light/dark legibility.

## Back-link

[← feature.md](./feature.md)
