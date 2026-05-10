# F20 — Balance widget — UI

## Layout

```
Aggregate mode
┌───────────────────────────────────┐
│ Total balance                     │
│ $12,345.67    +234.50 (+1.9 %)    │
│ [All accounts ▾]                  │
└───────────────────────────────────┘

Per-account mode
┌───────────────────────────────────┐
│ Chase Checking                    │
│ $8,200.10     +400.00 (+5.1 %)    │
│ [Chase Checking ▾]                │
└───────────────────────────────────┘

Rate pending
┌───────────────────────────────────┐
│ Total balance                     │
│ $12,345.67  ⚠ rate pending         │
│ [All accounts ▾]                  │
└───────────────────────────────────┘
```

## State machine

```
[mounted:computing] --computeBalance ok--> [populated]
[mounted:computing] --computeBalance pending flag--> [populated-pending]
[populated] --account dropdown change--> [populated:computing]
[populated] --filter change--> [populated:computing]
[populated:computing] --result ok--> [populated]
[populated:computing] --result pending--> [populated-pending]
```

## Event flow

1. Widget reads `dateRange`, `accounts`, `mainCurrency` from filter / settings stores.
2. Selects relevant txns (already shaped by parent) and opening balances.
3. Calls `computeBalance` with `convert` injected.
4. Renders amount + delta vs prior period.
5. Dropdown change updates a local `selectedAccountId` state and triggers recompute.

## Component mapping

| Block             | Implementation                        | Source                                                                                    |
| ----------------- | ------------------------------------- | ----------------------------------------------------------------------------------------- |
| Card layout       | Tailwind under `.jim-finance-root`    | [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian) |
| Account dropdown  | Custom React select                   | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)                  |
| Delta indicator   | React span with Lucide arrow icons    | same                                                                                      |
| Pending indicator | React span with Lucide `circle-alert` | same                                                                                      |

## Storybook

| component                                  | story file                          | variants                                                                                                                                     | mocks                                                                                             |
| ------------------------------------------ | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/ui/finance/BalanceWidget.tsx`         | `BalanceWidget.stories.tsx`         | `mounted-computing` (skeleton), `populated-aggregate-positive`, `populated-aggregate-negative`, `populated-per-account`, `populated-pending` | injected `computeBalance` returning canned values; injected store from `__stories__/mocks/store/` |
| `src/ui/finance/BalanceDeltaIndicator.tsx` | `BalanceDeltaIndicator.stories.tsx` | `up`, `down`, `flat`, `unknown-prior`                                                                                                        | none                                                                                              |
| `src/ui/finance/AccountModeDropdown.tsx`   | `AccountModeDropdown.stories.tsx`   | `aggregate`, `per-account-open`                                                                                                              | static account list                                                                               |

Stories use the Obsidian theme decorator. Reuse the `filter-store-mock` decorator from [F19](../dashboard-shell/ui.md).

## Back-link

[← feature.md](./feature.md)
