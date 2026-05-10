# F07 — UI: Tables

## Layout

```
+--------------------------------------------------------------------+
| .jim-txn-table-section                                             |
|   .jim-txn-table-header                                            |
|     Transactions (124)              [ ✓ Show deleted ]             |
|   .jim-table-overflow                                              |
|     +------------------------------------------------------------+ |
|     | DATE ▲ | DESC          | ACCT  | CAT  | AMOUNT | ACTIONS |  |
|     |--------|---------------|-------|------|--------|---------|  |
|     | 2026.. | Carrefour     | Chk   | Gro  |  -42.5 | …       |  |
|     | 2026.. | Bistro Lyon   | Chk   | Din  |  -18.9 | …       |  |
|     | ...                                                       |  |
|     +------------------------------------------------------------+ |
+--------------------------------------------------------------------+

+--------------------------------------------------------------------+
| .jim-transfers-section                                             |
|   header: "Transfer pairs (3)"                                     |
|   table: id | status | date | from | to | amount | actions        |
|   rows: paired (green badge), orphan (orange), invalid (red)       |
+--------------------------------------------------------------------+
```

Compact density (when `.jim-density-compact` is set): vertical padding shrinks ~30%.

## State machine

```mermaid
stateDiagram-v2
  [*] --> empty
  empty --> populated: rows>0
  populated --> populated_sorted: user clicks sort header
  populated --> hovered_row: cursor enters row
  hovered_row --> populated: cursor leaves
  populated --> focused_row: keyboard Tab
  focused_row --> populated: blur
  populated --> overflow_horizontal: viewport narrow
  any --> filtered_empty: filter excludes all rows
  filtered_empty --> populated: filters relaxed
  populated --> with_deleted: showDeleted=true
  with_deleted --> populated: showDeleted=false
```

## Event flow

1. Parent passes `rows`, `mainCurrency`, `transferStatus`, `ratePending` set, callbacks.
2. Table renders header row + body rows; sticky header.
3. User clicks sort header → callback updates parent's sort state → table re-renders rows.
4. User clicks `.jim-tr` (or presses Enter while focused) → `onRowClick(row.id)` fires.
5. User clicks `.jim-action-btn[data-action="restore"]` inside row's action cluster → `onRestore(row.id)`.
6. Horizontal overflow: shadow gradient appears at scroll edges.
7. Density global (F02) toggles `.jim-density-compact` ancestor; table CSS reacts.

## Component mapping

- [`TxnTable`](../../../../../src/ui/widgets/TxnTable.tsx) — sortable, filterable, click-to-edit.
- [`TransfersSection`](../../../../../src/ui/widgets/TransfersSection.tsx) — read-only, click-to-open pair modal.
- Soft-delete + retention row treatment: [project-structure.md `src/retention/`](../../../../standards/project-structure.md) for retention logic; UI just reads `deleted_at`.

## Storybook

| component          | story file                                    | variants                                                                                                                                                                                                                                                                                         | mocks                                                                 |
| ------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `TxnTable`         | `src/ui/widgets/TxnTable.stories.tsx`         | txn:populated, txn:empty, txn:filtered-empty (with hint), txn:with-deleted-rows, txn:rate-pending-rows, txn:long-descriptions (ellipsis), txn:compact-density (toolbar global), txn:narrow-viewport (overflow shadow), txn:sorted-asc, txn:sorted-desc, txn:focused-row (play fn tabs first row) | reuse `TXN_ROWS` fixture pattern from `ComposedDashboard.stories.tsx` |
| `TransfersSection` | `src/ui/widgets/TransfersSection.stories.tsx` | transfers:all-paired, transfers:orphans, transfers:invalid (mismatched amounts/currencies), transfers:mixed, transfers:empty, transfers:compact-density                                                                                                                                          | reuse `TRANSFER_ROWS` pattern                                         |

Every State-machine state has ≥ 1 variant: empty→txn:empty + transfers:empty; populated→txn:populated + transfers:mixed; populated_sorted→txn:sorted-asc + txn:sorted-desc; hovered_row + focused_row→txn:focused-row + manual hover; overflow_horizontal→txn:narrow-viewport; filtered_empty→txn:filtered-empty; with_deleted→txn:with-deleted-rows.

Decorator: shared `.jim-root` from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx); F02's `jimTheme` + density + viewport globals exercise variants without per-story args.

## Back-link

- [./feature.md](./feature.md)
