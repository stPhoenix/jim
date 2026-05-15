# Impl iteration 1 — F03 bulk-edit-wiring

## Summary

Wired the bulk-edit affordance end-to-end. Added a "Bulk edit" button to `TxnTable.tsx`'s existing `jim-bulk-bar` (left of "Delete"), threaded an `onBulkEdit` prop and a `selectionResetToken` through to the parent, and built `handleBulkEdit` in `FinanceViewBody.tsx` that opens `BulkEditModal` with a live preflight. Extracted the commit orchestration into a pure, testable helper `commitBulkEdit` (`src/transactions/bulkEditCommit.ts`) that runs unlink + bulkUpdate + bulkApplyTypeChange inside one outer `db.transaction`, emits the structured `txn.bulkEdit` log, and fires the success Notice with the affected count.

## Files touched

- `src/ui/widgets/TxnTable.tsx` — `onBulkEdit` prop, `selectionResetToken` prop, `initialSelected` prop, "Bulk edit" button before "Delete", selection reset via prop-driven `useEffect`.
- `src/ui/widgets/TxnTable.stories.tsx` — added `BulkEdit`, `BulkEditPending`, `BulkEditWithPaired` variants.
- `src/ui/dashboard/FinanceViewBody.tsx` — imported `BulkEditModal`, `classifyBulkSelection`, `commitBulkEdit`; added `handleBulkEdit`, the `selectionResetToken` state, and wired the prop on the rendered `TxnTable`.
- `src/ui/ComposedDashboard.stories.tsx` — new `populated-with-selection` mode and matching `PopulatedWithSelection` story; bulk-edit / bulk-delete props on the rendered `TxnTable`.
- `src/transactions/bulkEditCommit.ts` — new pure commit helper; the `commitBulkEdit` function orchestrates preflight → unlink → bulkUpdate → bulkApplyTypeChange inside `db.transaction`, with logger + notify side-effects.
- `tests/unit/ui/dashboard/financeViewBody.bulkEdit.test.ts` — new tests for the commit path.

## Tests added or updated

- `tests/unit/ui/dashboard/financeViewBody.bulkEdit.test.ts` — covers AC3 (clean selection patched + Notice + affected count), AC4 (soft-deleted rows patched, `updated_at` bumped), AC5 unlink (paired pairs unlinked first, both halves patched), AC5 skip (paired halves omitted, `skippedRows` reported), AC6 (category propagates to partner half without fallback), AC7 (atomicity — failure rolls back unlink + patch), AC8 (structured `info` log line with `txn.bulkEdit` and no PII), plus a type-only flip happy path.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- **Commit logic extracted to `src/transactions/bulkEditCommit.ts`.** Feature.md described `handleBulkEdit` as the sole orchestrator. Extracted the body into a pure module because the FinanceViewBody host owns React state / modal lifecycle and is awkward to unit-test directly; the extracted helper keeps `handleBulkEdit` ≤ 35 lines and aligns with the "push branching into helpers" guidance.
- **Selection reset via prop token.** Spec says "host calls TxnTable's `clearSelection` via a refresh tick". The existing `TxnTable` keeps `selected` in local state with no public clear hook. Added an optional `selectionResetToken: number` prop; bumping it from `FinanceViewBody` after a successful commit runs a `useEffect` that resets `selected`. Net behaviour matches FR-08 exactly (selection cleared after success only).
- **`initialSelected` prop on TxnTable.** Story-level pre-selection (`populated-with-selection` variant) needs a way to seed `selected` from the outside. Added an `initialSelected: ReadonlySet<string>` prop that runs once on mount; unused outside Storybook.

## Assumptions

- The FX-cache / categories adapter / accounts list rebuilds inside `FinanceViewBody` are unchanged; `handleBulkEdit` reads `adapters.categories.list()` live per FR-03 and `accountListNonArchived(snapshot)` per FR-04.
- Soft-deleted rows are intentionally included in the visible table when "Show deleted rows" is on; the commit path patches them the same as live rows (FR-09 verified by AC4 test).
- `notify` is optional on `FinanceViewBody`; when not provided the commit still proceeds and the structured log line still emits — matches the existing `handleBulkDelete` pattern.

## Open questions

- **F03-OQ-01** Kept the default: bulk-edit button to the left of "Delete".
- **F03-OQ-02** Kept the default: bulk modal opens on any selection size ≥ 1 (single-row included).
- **F03-OQ-03** Kept the default: on commit failure the modal stays open with an error Notice (modal close is gated by `onSubmit` resolving without throw).
