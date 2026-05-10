# F19 — Dashboard shell + filter bar

## Purpose

Composes the `FinanceView` layout (header / widgets / charts / table), renders the filter bar bound to the Zustand store, exposes the import button mount, and shows empty states when no data matches. Covers [FR-41 / FR-42 / FR-45 / FR-49](../../context.md#dashboard) and the dashboard side of [FR-41](../../context.md#filters); satisfies [NFR-02](../../context.md#non-functional-requirements).

## Scope

In scope:

- React layout under `.jim-finance-root`:
  - Header: filter bar + currency display + Import CSV button mount (button itself owned by [F13](../csv-import/feature.md)).
  - Widgets row mount slots for [F20 balance](../balance-widget/feature.md) and [F22 cashflow](../cashflow-widget/feature.md).
  - Charts row: three pie mount slots for [F21 pies](../pies/feature.md).
  - Table mount slot for [F23 txn-table](../txn-table/feature.md).
  - Transfers section mount slot for [F25 transfers-section](../transfers-section/feature.md).
- Filter bar controls:
  - Date range preset dropdown + custom range picker.
  - Categories multi-select (chips with click-to-remove).
  - Accounts multi-select.
  - Currencies multi-select.
  - Include-deleted toggle.
  - Clear filters button.
- Empty state: when filtered txn count is 0, render a centred message and disable widget rendering shells (no broken charts).
- Performance budget: initial render < 500 ms for 10 k txns.

Out of scope:

- Widget-specific UI (delivered by F20–F23, F25).
- Storage (already covered).

## Acceptance criteria

1. Opening the FinanceView renders header / widgets / charts / table sections in that vertical order.
2. Changing the date preset dropdown updates the store; all subscribed widgets receive the new range and re-render.
3. Toggling a category chip in the bar removes it from `categories[]`.
4. With no txns matching filters, each widget area shows an empty-state message; no chart skeletons render broken.
5. "Clear filters" resets the bar and stores defaults.
6. Initial render of a 10 k-row dataset under [NFR-02](../../context.md#non-functional-requirements) budget on a 2020-class laptop.

## Dependencies

- [F01 — plugin-foundation](../plugin-foundation/feature.md)
- [F11 — filter-store](../filter-store/feature.md)

## Implementation notes

- Layout / scoping per [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian).
- Hook ordering and selector hygiene per [code-style.md — React 18](../../../../standards/code-style.md#react-18) and [code-style.md — Zustand](../../../../standards/code-style.md#zustand).
- `lucide-react` icons per [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer).

## Open questions

- None. OQ-06 resolved → conditional transfer exclusion driven by `accounts[]` length: pies / cashflow / totals exclude transfers when no specific account is selected; the transfers section always shows them.
