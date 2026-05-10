# F05 — UI: BalanceWidget

## Layout

```
+----------------------------------------+
| .jim-balance-widget                    |
|----------------------------------------|
| BALANCE              [⏳ FX pending]   |  ← header row, label small, optional pill
|                                        |
|   €15,975.88                           |  ← hero amount
|                                        |
|   ▲ +€1,240.16  (+8.42%)               |  ← delta line, color from tokens
|                                        |
|   Checking    €4,321.50                |
|   Savings     €12,500.00               |
|   Credit Card ⏳ −€845.62               |  ← rate-pending indicator
+----------------------------------------+
```

Loading variant — same outer frame; amount/delta/rows replaced by `.jim-skeleton` bars.

## State machine

```mermaid
stateDiagram-v2
  [*] --> empty
  empty --> loading: data requested
  loading --> populated: data ready
  loading --> error: provider failed
  populated --> mixed_pending: any acct ratePending=true
  mixed_pending --> populated: FX backfill complete
  populated --> negative_delta: delta<0
  negative_delta --> populated: delta>=0
```

## Event flow

1. Parent passes new props (`aggregateBalance`, `delta`, `perAccountBalance`, `loading`).
2. Component renders header → amount → delta → list.
3. If `loading`, replace amount + delta + list with skeleton blocks.
4. If `aggregateRatePending`, render pill in header. Per-account rows where `ratePending=true` render hourglass icon before the amount.
5. No user interactions inside the widget — read-only.

## Component mapping

- [`BalanceWidget`](../../../../../src/ui/widgets/BalanceWidget.tsx).
- Icon source: `lucide-react` per [tech-stack.md § UI Layer — Icons row](../../../../standards/tech-stack.md).

## Storybook

| component       | story file                                 | variants                                                                                                                                                                                                                              | mocks                                                                       |
| --------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `BalanceWidget` | `src/ui/widgets/BalanceWidget.stories.tsx` | balance:populated, balance:loading (skeleton), balance:empty (no accounts), balance:negative-delta, balance:rate-pending-aggregate, balance:rate-pending-per-account, balance:single-account, balance:many-accounts (8 rows, scrolls) | inline `accounts` array + `perAccountBalance` map (already present pattern) |

Every State-machine state has ≥ 1 variant: empty→balance:empty; loading→balance:loading; populated→balance:populated; mixed_pending→balance:rate-pending-aggregate + balance:rate-pending-per-account; negative_delta→balance:negative-delta. `error` state currently surfaces as `empty` with a hint — covered by balance:empty.

Decorator: shared `.jim-root` from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx); F02's `jimTheme` global exercises dark + light.

## Back-link

- [./feature.md](./feature.md)
