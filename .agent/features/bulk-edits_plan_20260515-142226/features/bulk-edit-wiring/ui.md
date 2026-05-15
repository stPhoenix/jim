# UI — F03 TxnTable button + commit flow

## Layout

Primary surface — the existing `jim-bulk-bar` inside `TxnTable.tsx`, with the new "Bulk edit" button (left of "Delete"):

```
┌───────────────────────────────────────────────────────────────────────────┐
│  [✓] Date   Account  Category   Description       Original     Main      │
├───────────────────────────────────────────────────────────────────────────┤
│  [✓] 2026-05-13  Chase   Groceries  Trader Joe's   -42.10 USD  -42.10 USD │
│  [✓] 2026-05-12  Chase   Salary     Acme Inc        2500.00 USD …         │
│  [ ] 2026-05-11  Amex    Dining     Sushi Bar      -38.00 USD  -38.00 USD │
└───────────────────────────────────────────────────────────────────────────┘

  ┌──────────────────────────────────────────────────────────────────┐
  │  2 selected   [ Clear ]              [ ✎ Bulk edit ]  [ 🗑 Delete ] │
  └──────────────────────────────────────────────────────────────────┘
```

Variant — bulk-action bar after a successful commit (selection cleared, banner gone):

```
┌───────────────────────────────────────────────────────────────────────────┐
│  Toast (Notice): "Updated 2 transactions"                                 │
└───────────────────────────────────────────────────────────────────────────┘
```

The modal itself is fully specified in [F02 ui.md](../bulk-edit-modal/ui.md). F03 only owns the trigger surface + the post-commit flow.

## State machine

```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty: 0 selected, bulk-bar hidden
    Empty --> Selected: user ticks ≥ 1 row
    Selected --> Empty: user unticks all / clicks Clear
    Selected --> ModalOpen: user clicks "Bulk edit"
    ModalOpen --> Selected: user clicks Cancel / Esc
    ModalOpen --> Committing: user clicks Save inside modal
    Committing --> Empty: success — selection cleared, Notice("Updated N transactions"), refresh
    Committing --> ModalOpen: rollback — error banner inside modal, selection intact
    Selected --> Empty: user clicks "Delete" (existing bulk-delete path, unchanged)
```

## Event flow

1. **Tick checkboxes** — TxnTable internal `selected` set updates → bulk-bar renders.
2. **Click Bulk edit** → `onBulkEdit(selectedRows)` fires in TxnTable → `handleBulkEdit` in `FinanceViewBody.tsx`.
3. **Host preflight** — `classifyBulkSelection` (from F01) runs against the selected ids using `snapshot.transferStatusMap` to compute `pairedConflictsByField` and `categoryPaired`.
4. **Open modal** — `new BulkEditModal(app, { ... }).open()` (mirrors `TxnEditModal` pattern). React renders `BulkEditForm` (F02).
5. **User edits + Save** — `BulkEditForm.onSubmit(values, conflictResolution)` resolves up to `FinanceViewBody`.
6. **Commit** — host opens one outer `db.transaction`. Sequence:
   1. For each unique `transfer_id` in `pairedConflicts` where the chosen resolution is "Unlink and apply": `pairOps.unlinkPair(transfer_id)`.
   2. Build the working id set: clean ids ∪ (unlinked ids if "Unlink and apply") ∪ (partner halves for categoryPaired) ∖ (skipped ids if "Skip these rows").
   3. If `values.category || values.account_id`: `adapters.txns.bulkUpdate(workingIds, { ...patch })`.
   4. If `values.target_type`: `adapters.txns.bulkApplyTypeChange(workingIds, values.target_type)`.
7. **Resolve** — `notify('Updated N transactions', 'success')`, `logger.info('txn.bulkEdit', { ... })`, modal closes, host calls TxnTable's `clearSelection` via a refresh tick → `Empty`.
8. **Reject** — caught in `handleBulkEdit`, `notify('Bulk edit failed: <msg>', 'error')`, modal stays open per [F03-OQ-03](./feature.md#open-questions), no logger.error PII.
9. **Cancel** — modal calls `onCancel` → close, no adapter calls, selection intact.

## Component mapping

| Block in layout | React component / file | Notes |
|---|---|---|
| `jim-bulk-bar` region | `src/ui/widgets/TxnTable.tsx` (edit) | Insert new `<button>` before existing Delete |
| "Bulk edit" button | `<button className="jim-bulk-edit">` + `Pencil` icon | `lucide-react` already in stack — see [tech-stack.md "UI Layer"](../../../../standards/tech-stack.md) |
| Modal trigger | `BulkEditModal` (F02) | `new BulkEditModal(app, { ... }).open()` |
| Commit orchestration | `handleBulkEdit` in `src/ui/dashboard/FinanceViewBody.tsx` | Sibling of `handleBulkDelete` |
| Success / failure Notice | Obsidian `Notice` | Via existing `notify` prop on `FinanceViewBody` |
| Structured logging | `Logger` prop already on `FinanceViewBody` | See [code-style.md "Logging"](../../../../standards/code-style.md) |

## Storybook

| component | story file | variants | mocks |
|---|---|---|---|
| `src/ui/widgets/TxnTable.tsx` (existing — extend) | `src/ui/widgets/TxnTable.stories.tsx` (existing — extend) | **NoSelection** (existing) · **OneSelected** (1 ticked, both bulk buttons visible) · **MultiSelected** (3 ticked, no paired rows) · **MultiSelected-WithPaired** (3 ticked, 1 is paired transfer half — clicking Bulk edit triggers the parent's `onBulkEdit` stub) · **BulkEdit-pending** (parent simulates onBulkEdit by returning a deferred Promise; button shows pressed state) | Reuse `src/testing/fixtures.ts` factories per [project-structure.md](../../../../standards/project-structure.md). `onBulkEdit: action('bulk-edit')` for non-pending variants; deferred Promise for the pending variant. `transferStatus` Map pre-seeded for the WithPaired variant. |
| `src/ui/ComposedDashboard.stories.tsx` (existing — extend) | same file (existing) | Add **populated-with-selection** variant: snapshot has 5 transactions, 2 selected by default so the bulk-bar + new Bulk edit button render in the full composed dashboard layout. | Existing dashboard fixtures + selection-preloaded TxnTable wrapper. |

Every state in the State machine maps to ≥ 1 variant:

| State | Variant(s) covering it |
|---|---|
| Empty | NoSelection |
| Selected | OneSelected, MultiSelected, MultiSelected-WithPaired, populated-with-selection |
| ModalOpen | Covered in F02 stories (`BulkEditForm.stories.tsx`) |
| Committing | BulkEdit-pending (deferred onBulkEdit) + F02 "Submitting" variant |
| (success → Empty) | Story-level not directly testable without integration harness; covered by `tests/unit/ui/dashboard/financeViewBody.bulkEdit.test.ts` in F03 acceptance criterion 3. |
| (rollback → ModalOpen) | Covered by F02 "SchemaError" + a new BulkEditForm story variant if needed during impl. |

Decorators required: `.jim-root` wrapper (already in existing TxnTable stories). No new globals.

## Back-link

[../bulk-edit-wiring/feature.md](./feature.md)
