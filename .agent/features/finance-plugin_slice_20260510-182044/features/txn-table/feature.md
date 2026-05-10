# F23 — Transaction table

## Purpose

Sortable, virtualised txn table with edit/delete actions, status badges (rate pending, orphan, invalid transfer), Show-deleted toggle, and Restore action. Covers [FR-16](../../context.md#transactions) and [FR-50 / FR-51 / FR-52 / FR-53 / FR-54](../../context.md#table).

## Scope

In scope:

- Columns per FR-50: date, account, category, description, original amount, original currency, amount in main, actions.
- Sortable per FR-51: date, name (description), category, account, original amount, amount in main. Default sort date desc.
- Virtualisation when visible row count > 500. Render budget < 100 ms.
- Row click opens [F24 txn-edit-modal](../txn-edit-modal/feature.md).
- "Show deleted" toggle binds to filter store `includeDeleted`. Soft-deleted rows render at reduced opacity with a "Restore" action.
- Status badges per row: `rate pending` (from F14), `orphan` / `invalid transfer` (from F16).

Out of scope:

- Bulk edit ([context.md — Out of scope](../../context.md#out-of-scope)).
- Pagination — virtualisation alone.

## Acceptance criteria

1. Default render shows date desc.
2. Clicking a column header toggles asc/desc; clicking a third time clears sort and reverts to default.
3. Toggling "Show deleted" surfaces soft-deleted rows; clicking "Restore" calls `restoreTxn` and the row returns to normal styling.
4. Row click opens the edit modal pre-filled with row data.
5. With 5 k filtered rows, scroll-driven virtualisation keeps render < 100 ms ([NFR-02](../../context.md#non-functional-requirements) related).
6. Status badges visible alongside amount column when applicable.

## Dependencies

- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F14 — fx-backfill](../fx-backfill/feature.md) (rate pending source)
- [F16 — transfer-pairing](../transfer-pairing/feature.md)
- [F18 — locale-formatting](../locale-formatting/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md)

## Implementation notes

- Virtualisation via a small in-tree windowing helper (no third-party table lib added — keep bundle within [NFR-09](../../context.md#non-functional-requirements)).
- Row keying uses txn `id` (stable). Per [code-style.md — React 18](../../../../standards/code-style.md#react-18), never the array index.
- Click-to-edit through Obsidian `Modal` portal per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).

## Open questions

- None feature-specific.
