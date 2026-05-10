# F03 — UI: Dashboard shell

## Layout

```
+----------------------------------------------------------------+
| .jim-dashboard                                                 |
|----------------------------------------------------------------|
| FilterBar (F04)                                                |
|----------------------------------------------------------------|
| .jim-widgets-row                                               |
|  +----------------+ +-------------------------------+          |
|  | BalanceWidget  | | CashflowWidget                |          |
|  +----------------+ +-------------------------------+          |
|----------------------------------------------------------------|
| .jim-charts-row                                                |
|  +------------+ +------------+ +------------+                 |
|  | Pie 1      | | Pie 2      | | Pie 3      |                 |
|  +------------+ +------------+ +------------+                 |
|----------------------------------------------------------------|
| .jim-table-section          TxnTable                           |
|----------------------------------------------------------------|
| .jim-transfers-section      TransfersSection                   |
+----------------------------------------------------------------+
```

Empty variant:

```
+----------------------------------------------------------------+
| .jim-dashboard                                                 |
|   .jim-empty-state                                             |
|     [icon]                                                     |
|     "No data yet"                                              |
|     "Import a CSV to get started"                              |
|     [Import CSV] (primary)                                     |
+----------------------------------------------------------------+
```

Loading variant: same grid skeleton with `.jim-skeleton` placeholders in each slot.

## State machine

```mermaid
stateDiagram-v2
  [*] --> empty
  empty --> loading: import started
  loading --> populated: import success
  loading --> empty: import failed (no rows)
  populated --> mixed_currency: any txn currency ≠ main + FX pending
  mixed_currency --> populated: FX backfill complete
  populated --> empty: retention purge to zero rows
```

## Event flow

1. Plugin mounts `FinanceViewShell` → `DashboardShell`.
2. Zustand filter store + `useFinanceData` hook resolve state (empty / loading / populated / mixed-currency).
3. `DashboardShell` selects a render branch but keeps the same outer grid container.
4. Each slot consumes its widget; for empty/loading, slot receives a placeholder node from the shell.
5. User clicks `Import CSV` in `EmptyState` CTA → triggers `onImportCsv` prop → host opens file picker.

## Component mapping

- [`DashboardShell`](../../../../../src/ui/dashboard/DashboardShell.tsx) — composition root.
- [`EmptyState`](../../../../../src/ui/dashboard/EmptyState.tsx) — empty-state primitive.
- [`FinanceViewBody`](../../../../../src/ui/dashboard/FinanceViewBody.tsx) — wraps shell + filter store wiring.
- [`FinanceViewShell`](../../../../../src/ui/FinanceViewShell.tsx) — plugin-level mount point.
- [`ComposedDashboard.stories.tsx`](../../../../../src/ui/ComposedDashboard.stories.tsx) — integration story.
- Style primitives + Recharts theming approach: [tech-stack.md § UI Layer](../../../../standards/tech-stack.md).

## Storybook

| component           | story file                                    | variants                                                                                                                       | mocks                                              |
| ------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `DashboardShell`    | `src/ui/dashboard/DashboardShell.stories.tsx` | shell:default-slots, shell:empty (no slots passed), shell:no-filter-bar-actions, shell:wide-viewport, shell:sidebar-viewport   | inline slot stubs                                  |
| `EmptyState`        | `src/ui/dashboard/EmptyState.stories.tsx`     | empty:default, empty:with-cta, empty:without-icon, empty:long-hint                                                             | none                                               |
| `FinanceViewShell`  | `src/ui/FinanceViewShell.stories.tsx`         | shell:default, shell:loading, shell:populated-fixture, shell:light-theme                                                       | uses fixtures from `ComposedDashboard.stories.tsx` |
| `ComposedDashboard` | `src/ui/ComposedDashboard.stories.tsx`        | dashboard:populated, dashboard:empty, dashboard:loading, dashboard:mixed-currency (FX pending), dashboard:retention-zero (new) | inline data fixtures already in file               |

Every State-machine state maps: empty → `dashboard:empty` + `shell:empty` + `empty:default`; loading → `dashboard:loading` + `shell:loading`; populated → `dashboard:populated` + `shell:populated-fixture`; mixed_currency → `dashboard:mixed-currency`; retention purge to zero → `dashboard:retention-zero`.

Decorator: shared `.jim-root` from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx); F02's `viewport` globals exercise sidebar / narrow / wide.

## Back-link

- [./feature.md](./feature.md)
