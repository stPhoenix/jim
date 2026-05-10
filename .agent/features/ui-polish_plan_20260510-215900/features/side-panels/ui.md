# F09 — UI: Side panels (Account mgmt, FX inspector)

## Layout

```
+--------------------------------------------------+
| AccountMgmtPanel                                 |
|--------------------------------------------------|
| .jim-panel-section                               |
|   Accounts (3)            [+ Add account]        |
|   ─────────────────────────────────────          |
|   Checking      EUR    [Edit] [Archive]          |
|   Savings       EUR    [Edit] [Archive]          |
|   Credit Card   USD    [Edit] [Archive] (Archived)|
|                                                  |
| .jim-panel-section                               |
|   Opening balances                               |
|   ─────────────────────────────────────          |
|   .jim-table jim-ob-table                        |
|   | CUR | AMOUNT | DATE       | ACTIONS |        |
|   | EUR |  +500  | 2025-01-01 |   ✕     |        |
|                                                  |
|   [Currency ▾] [Amount] [Date] [+ Add]           |
+--------------------------------------------------+

+--------------------------------------------------+
| FxInspectorPanel                                 |
|--------------------------------------------------|
| .jim-panel-section                               |
|   Filters                                        |
|   [Date from] [Date to] [Currency ▾]             |
|                                                  |
| .jim-table jim-fx-table                          |
|   | DATE       | BASE | QUOTE | RATE   | SRC |   |
|   | 2026-05-08 | EUR  | USD   | 1.0823 |  F  |   |
|                                                  |
| .jim-panel-section                               |
|   Lookup                                         |
|   [Date] [Base] [Quote] [Lookup]                 |
|   .jim-card                                      |
|     2026-05-08                                   |
|     1 USD = 0.92 EUR                             |
|     Source: Frankfurter • fetched 2026-05-08      |
+--------------------------------------------------+
```

## State machine

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> adding_account: user clicks +Add
  adding_account --> idle: confirm / cancel
  idle --> editing_account: user clicks Edit
  editing_account --> idle: confirm / cancel
  idle --> archiving: click Archive
  archiving --> idle: confirm
  idle --> fx_browsing: filters applied
  fx_browsing --> fx_idle: filters cleared
  fx_idle --> fx_lookup: lookup form submitted
  fx_lookup --> fx_card_visible: result ready
  fx_card_visible --> fx_lookup: new lookup
  fx_lookup --> fx_error: provider failed
```

## Event flow

1. AccountMgmtPanel: list reads from accounts adapter; add/edit/archive callbacks invoke adapter mutations; opening-balance ledger reads from openingBalances adapter.
2. FxInspectorPanel: filters control passes range to the FX adapter; results table fills; lookup form posts a `(date, base, quote)` query, result populates `.jim-card`; error sets footnote.

## Component mapping

- [`AccountMgmtPanel`](../../../../../src/ui/modals/AccountMgmtPanel.tsx).
- [`FxInspectorPanel`](../../../../../src/ui/modals/FxInspectorPanel.tsx).
- Adapters: [`src/accounts/`](../../../../../src/accounts), [`src/openingBalances/`](../../../../../src/openingBalances), [`src/fx/`](../../../../../src/fx). UI consumes only adapter return values per [code-style.md § Imports & Module Boundaries](../../../../standards/code-style.md).

## Storybook

| component          | story file                                   | variants                                                                                                                                                                                   | mocks                                                                 |
| ------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `AccountMgmtPanel` | `src/ui/modals/AccountMgmtPanel.stories.tsx` | accounts:empty, accounts:few, accounts:many, accounts:with-archived, accounts:add-form-open, accounts:edit-form-open, accounts:opening-balances-populated, accounts:opening-balances-empty | inline `accounts` array + `openingBalances` map; callbacks via `fn()` |
| `FxInspectorPanel` | `src/ui/modals/FxInspectorPanel.stories.tsx` | fx:idle, fx:filtered-range, fx:lookup-success, fx:lookup-error, fx:no-rates, fx:long-range (overflow), fx:narrow-viewport                                                                  | inline `fxRates` rows + lookup-fn mock                                |

Every State-machine state has ≥ 1 variant: idle→accounts:few + fx:idle; adding_account→accounts:add-form-open; editing_account→accounts:edit-form-open; archiving→accounts:with-archived; fx_browsing→fx:filtered-range; fx_idle→fx:idle; fx_lookup + fx_card_visible→fx:lookup-success; fx_error→fx:lookup-error.

Decorator: shared `.jim-root` from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx); F02 globals apply.

## Back-link

- [./feature.md](./feature.md)
