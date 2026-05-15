# F03 — TxnTable button + FinanceViewBody wiring + logging

## Purpose

Surface the bulk-edit affordance in the existing bulk-action bar of `TxnTable.tsx`, route the click to a new `onBulkEdit` callback, and implement the host-side commit flow in `FinanceViewBody.tsx` that combines the F01 preflight + F01 adapter primitives + (optional) `TransferPairOps.unlinkPair` + dashboard refresh + structured logging + user `Notice`. Covers [FR-01](../../context.md#functional-requirements), [FR-08](../../context.md#functional-requirements), [FR-09](../../context.md#functional-requirements), the end-to-end half of [FR-10](../../context.md#functional-requirements), [FR-12](../../context.md#functional-requirements).

## Scope

In scope. (All file paths sit under the frontend tree; impl artifacts list them explicitly.)
- Edit `TxnTable.tsx`:
  - Add `onBulkEdit?: (rows: readonly TxnTableRow[]) => void` to `TxnTableProps`.
  - Render a "Bulk edit" button in the existing `jim-bulk-bar` (`TxnTable.tsx:237`), placed before the "Delete" button. Disabled when `!props.onBulkEdit`. `aria-label="Bulk edit N selected transactions"`.
  - On click: call `props.onBulkEdit(props.rows.filter(r => selected.has(r.id)))`. Do **not** clear the selection here — the parent decides when to clear (after a successful commit only, matching [FR-08](../../context.md#functional-requirements) / [FR-14](../../context.md#functional-requirements)).
- Edit `FinanceViewBody.tsx`:
  - Add `handleBulkEdit(rows: readonly TxnTableRow[])` next to the existing `handleBulkDelete` (`FinanceViewBody.tsx:332`).
  - Steps inside `handleBulkEdit`:
    1. Build the live `categories` list via `adapters.categories.list().map(c => c.name)`.
    2. Build the `accounts` list via `accountListNonArchived(snapshot)`.
    3. Use the F01 preflight against the user-picked field set (re-run after Save with the actual values) to derive `pairedConflictsByField` and `categoryPaired`.
    4. Open `BulkEditModal` with the preflight summary (count + pairedCount).
    5. On `onSubmit(values, conflictResolution)`:
       - Open an outer `db.transaction(() => { ... })`.
       - For paired conflicts where the user chose "Unlink and apply", call `TransferPairOps.unlinkPair(transfer_id)` for each unique `transfer_id`.
       - For paired conflicts where the user chose "Skip these rows", filter those ids out of the working set.
       - For `categoryPaired` ids, expand the working set to include the partner halves (so category propagates to both halves, matching `applyTxnPairEdit` precedent at `FinanceViewBody.tsx:507`).
       - Call `adapters.txns.bulkUpdate(workingIds, {category?, account_id?})` if any non-type field set.
       - Call `adapters.txns.bulkApplyTypeChange(workingIds, target)` if type set.
    6. After commit: `notify?.(\`Updated ${affected} transactions\`, 'success')`, `refresh()`, and have the parent close the modal.
  - Structured log via the existing `logger`: `logger.info('txn.bulkEdit', { count, fields, unlinkedPairs, skippedRows, durationMs })`. Caveat per [code-style.md "Logging"](../../../../standards/code-style.md) — no PII / amounts / descriptions in `info`.
- Update tests:
  - `financeViewBody.bulkEdit.test.ts` (new) — exercises the commit-path branches (no conflict / unlink-and-apply / skip / category-propagation).
  - Update `ComposedDashboard.stories.tsx` selection-fixture so the bulk-edit button shows up in the populated variant.

Out of scope:
- Adapter primitives + preflight helper (F01).
- Modal & form internals (F02).
- Settings tab changes / undo log (deferred per [OQ-05](../../context.md#open-questions)).

## Acceptance criteria

1. With ≥ 1 row selected the bulk-action bar shows a "Bulk edit" button immediately before "Delete"; clicking it calls `onBulkEdit` with the selected rows. _(traces [FR-01](../../context.md#functional-requirements))_
2. The button's `aria-label` includes the live selection count. _(traces [NFR-02](../../context.md#non-functional-requirements))_
3. Successful commit closes the modal, clears the table selection, refreshes the dashboard snapshot, and surfaces a success `Notice` with the exact affected-row count. _(traces [FR-08](../../context.md#functional-requirements))_
4. Soft-deleted rows in the selection are patched the same as live rows; `updated_at` bumps for every patched row. _(traces [FR-09](../../context.md#functional-requirements))_
5. When the selection contains paired halves and the user picks an account or type change:
   - "Unlink and apply" path: each affected `transfer_id` is unlinked once (`TransferPairOps.unlinkPair`) before the bulk apply; both halves then patched.
   - "Skip these rows" path: paired halves omitted from the working set; rows reported in `skippedRows` log field. _(traces [FR-10](../../context.md#functional-requirements))_
6. Category bulk-edit on a paired half propagates to the partner half automatically (no fallback prompt needed), matching the precedent in `applyTxnPairEdit` (`src/ui/dashboard/FinanceViewBody.tsx:507`). _(traces [FR-10](../../context.md#functional-requirements))_
7. The entire commit (unlink + bulk update + sign flip) runs inside **one outer** `db.transaction`. Failure inside any step rolls back the whole operation. _(traces [FR-07](../../context.md#functional-requirements) — atomicity boundary moves to F03 because the host composes adapter calls.)_
8. A structured `txn.bulkEdit` log line emits at `info` level with `{count, fields, unlinkedPairs, skippedRows, durationMs}`. No transaction text or amounts in the payload. _(traces [FR-12](../../context.md#functional-requirements))_
9. Cancel path (user closes modal or clicks Cancel) does not call any adapter method, does not clear selection, does not log a `txn.bulkEdit` event. _(traces [FR-14](../../context.md#functional-requirements))_
10. Storybook: the existing `ComposedDashboard.stories.tsx` "populated" variant gains a story state with rows pre-selected so reviewers can see the new button live. _(traces [NFR-04](../../context.md#non-functional-requirements))_

## Dependencies

- [F01 — bulk-apply-primitive](../bulk-apply-primitive/feature.md) — `bulkUpdate`, `bulkApplyTypeChange`, `classifyBulkSelection`.
- [F02 — bulk-edit-modal](../bulk-edit-modal/feature.md) — `BulkEditModal`, `BulkEditForm`, schema, prop contract.

Linked context: [../../context.md](../../context.md) (FR-01, FR-07..10, FR-12, FR-14, NFR-02, NFR-04).

## Implementation notes

- TxnTable button placement mirrors the existing Delete button (same `<button type="button">` idiom + `lucide-react` icon, proposed `Pencil`). Keep the dual-button layout aligned with the existing `.jim-bulk-spacer` div in `TxnTable.tsx:243`.
- `FinanceViewBody.handleBulkEdit` follows the same pattern as `handleBulkDelete` (`FinanceViewBody.tsx:332`) — pass the dashboard snapshot, derive the paired-status map from `snapshot.transferStatusMap`, never read `app.vault.adapter` here.
- One outer `db.transaction` per the rule in [code-style.md "sql.js / SQLite"](../../../../standards/code-style.md) ("Wrap multi-statement mutations in `BEGIN`/`COMMIT`"). The F01 adapter methods each open their own inner transaction; sql.js nested `BEGIN`/`COMMIT` is a no-op savepoint at the top — confirm during impl.
- Notifications go through the existing `notify` prop already threaded into `FinanceViewBody` (see signature at `FinanceViewBody.tsx:60`).
- Logger plumbing already on the component (`logger: Logger` prop). Use structured key/value per [code-style.md "Logging"](../../../../standards/code-style.md).
- Existing storybook composition (`src/ui/ComposedDashboard.stories.tsx`) drives the populated table; reuse fixtures from `src/testing/fixtures.ts`.
- Per [best-practices.md "Single Responsibility"](../../../../standards/best-practices.md), keep `handleBulkEdit` focused on orchestration — push branching into helpers (`buildWorkingSet`, `applyResolution`) if the function exceeds ~40 lines.

## Open questions

- **F03-OQ-01** Should the bulk-edit button live to the left or the right of Delete? Proposed default: left, so destructive action stays rightmost (matches Obsidian's modal-footer convention).
- **F03-OQ-02** Behaviour when the user has only **one** row selected and clicks Bulk edit: does the bulk modal open (per [OQ-04](../../context.md#open-questions)) or does the existing single-row edit modal open instead? Proposed default: bulk modal opens — predictable affordance even on size-1 selection.
- **F03-OQ-03** When commit fails (rollback) should the modal stay open with an error banner or close + Notice? Proposed default: stay open so the user can retry without re-selecting everything.
