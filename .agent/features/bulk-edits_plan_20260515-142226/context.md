# Context — Bulk edits

## Scope

Bulk-edit action on the transactions table (`src/ui/widgets/TxnTable.tsx`). With ≥ 1 row selected the user can apply a partial patch — any combination of (a) category, (b) account, (c) transaction type (income → positive sign, expense → negative sign) — to every selected row in one atomic operation.

Builds on the existing multi-row selection model already wired into `TxnTable.tsx` (`selected: ReadonlySet<string>`, `toggleAllVisible`, `handleBulkDelete`) and on `TransactionsAdapter.update`.

## Out of scope

- Bulk edit of date, original_amount magnitude, currency, description, transaction_id, or transfer_id.
- Bulk action on transfer pairs as such — i.e. no "bulk re-link", "bulk swap halves", "bulk unlink". Bulk delete on pairs already exists and is unchanged.
- Selection across pagination / search-filtered-out rows (selection model is whatever the existing UI already produces).
- Undo / redo. Soft-delete remains the recovery path.
- Bulk delete (already implemented).

## Actors

- **End user** — Obsidian user with the Jim plugin installed, viewing the FinanceView dashboard.
- **TransactionsAdapter** — sole owner of writes to the `transactions` table.
- **TransferPairOps** — owner of writes affecting transfer-pair invariants.
- **CategoriesAdapter** — read-only consumer here (used to populate the category picker).
- **AccountsAdapter** — read-only consumer here (used to populate the account picker).

## Functional requirements

- **FR-01** The TxnTable bulk-action bar (`jim-bulk-bar`) SHALL render a "Bulk edit" button alongside the existing "Delete" button whenever `selected.size > 0`.
- **FR-02** Clicking "Bulk edit" SHALL open an Obsidian `Modal` hosting a React form with three optional fields: Category, Account, Transaction type. Empty / unchanged fields SHALL be omitted from the patch.
- **FR-03** Category field SHALL be a dropdown sourced from `CategoriesAdapter.list()` (live, not the snapshot's `allCategories`). Free-text entry is not permitted in v1 of bulk edit. The dropdown SHALL include a sentinel "— no change —" option that is selected by default.
- **FR-04** Account field SHALL be a dropdown of non-archived accounts (matching the source list used by `TxnEditForm`). The dropdown SHALL include a sentinel "— no change —" option that is selected by default.
- **FR-05** Transaction type field SHALL be a tri-state: "— no change —" (default), "Income" (force `original_amount > 0`), "Expense" (force `original_amount < 0`). Setting a type SHALL flip the sign of `original_amount` for rows whose current sign does not match; rows already on the target sign SHALL be left untouched. Magnitude (absolute value) SHALL be preserved.
- **FR-06** Submitting the form with all three fields set to "— no change —" SHALL be disabled (Save button disabled).
- **FR-07** The patch SHALL be applied to every row whose id is in the selection, in a single SQL transaction (`FinanceDb.transaction`). Partial failure SHALL roll back the whole transaction.
- **FR-08** After a successful apply the modal SHALL close, the selection SHALL clear, the dashboard SHALL refresh (`refresh()` callback already used by `handleBulkDelete`), and a success `Notice` SHALL report `"Updated <N> transactions"`.
- **FR-09** Already soft-deleted rows in the selection SHALL be patched the same as live rows. `updated_at` SHALL bump for every patched row.
- **FR-10** Rows in the selection that are part of a paired transfer (`transferStatus === 'paired'` AND `transfer_id !== null`) SHALL be subject to transfer-pair guardrails:
  - Category bulk-edit on a paired half SHALL also update the partner half (matching the existing pair-edit invariant in `applyTxnPairEdit`).
  - Account bulk-edit on a paired half SHALL be blocked for that half (would violate FR-TRANSFER-03b — pair halves must reference different accounts). The pre-flight check SHALL surface a per-row warning and SHALL refuse to commit unless the user confirms a fallback: "Unlink affected pairs and apply" (calls `TransferPairOps.unlinkPair` first) or "Skip these rows".
  - Type bulk-edit on a paired half SHALL be blocked for that half (would violate FR-TRANSFER-03c — opposite signs). Same fallback: "Unlink affected pairs and apply" or "Skip these rows".
- **FR-11** The bulk-edit modal SHALL display a one-line summary above the form: `"Editing <N> transactions (<M> in paired transfers)"` so the user knows the blast radius before committing.
- **FR-12** All writes SHALL log a structured event `txn.bulkEdit` (level `info`) with `{ count, fields: ('category'|'account'|'type')[], unlinkedPairs, skippedRows, durationMs }`. No transaction descriptions or amounts in info-level logs.
- **FR-13** A new `TransactionsAdapter` method (proposed name `bulkApplyTypeChange(ids, target)`) SHALL be introduced to flip signs in bulk, because the existing `update()` path forbids mutating `original_amount` (see `FORBIDDEN_PATCH_FIELDS` in `transactionsAdapter.ts:16`). Existing category/account bulk apply MAY reuse a tight loop over `update()`; this is acceptable because the loop is already inside a single DB transaction.
- **FR-14** The bulk-edit modal SHALL be cancelable (button + Esc). Cancel SHALL leave the selection intact (no surprise loss of work).

## Non-functional requirements

- **NFR-01** Performance: 1 000 selected rows × 3 fields SHALL apply in under 250 ms on the dev vault profile. Achieved by wrapping all mutations in a single `BEGIN`/`COMMIT` and using prepared statements.
- **NFR-02** Accessibility: modal SHALL be keyboard-traversable (Tab/Shift-Tab), have `aria-labelledby` on each field, announce success/error via `Notice`. Bulk-edit button SHALL have `aria-label` including the selection count (matching existing bulk-delete button pattern).
- **NFR-03** Bundle impact: no new runtime dependency. Reuse `Modal`, React, Zustand store, `TxnFormValues`-style shape.
- **NFR-04** Tests: pure-logic helpers (patch-builder, paired-row preflight, sign-flip) SHALL ship with Vitest unit tests under `tests/unit/transactions/` and `tests/unit/ui/modals/`. UI integration SHALL ship as Storybook stories per project convention (`*.stories.tsx`).
- **NFR-05** Type safety: patch values flow through a Zod schema at the form boundary; no `any`.

## Constraints

- TypeScript strict, no `any`, no `enum`, no default exports — per `.agent/standards/code-style.md`.
- All DB writes go through adapter methods; UI SHALL NOT call `db.run` directly — per `.agent/standards/code-style.md` "sql.js / SQLite" section.
- Cross-cutting layer rule: UI → State → Domain → Adapters → Platform. Bulk-edit modal lives in `src/ui/modals/`, the adapter change lives in `src/transactions/`.
- SRS `FR-TXN-08` (`.agent/srs/finance-plugin.md:79`) declared bulk edit out of scope for v1. This feature explicitly supersedes that note for the post-v1 roadmap item on `.agent/srs/finance-plugin.md:30`.
- Transfer-pair invariants from `.agent/srs/finance-plugin.md:101-110` (FR-TRANSFER-01..05) remain authoritative — bulk operations SHALL NOT silently violate them.

## Glossary

| Term | Definition |
|------|------------|
| **Bulk edit** | Applying a single partial patch to ≥ 2 selected transaction rows in one atomic operation. |
| **Transaction type** | A virtual attribute derived from `Math.sign(transactions.original_amount)`: positive = income, negative = expense. Not a stored column. |
| **Partial patch** | A record containing only the fields the user changed; unspecified fields keep their per-row current value. |
| **Paired half** | A non-deleted transaction whose `transfer_id` matches exactly one other non-deleted transaction with opposite sign on a different account — see `src/transfers/classifyTransfers.ts`. |
| **Selection** | The `ReadonlySet<string>` of transaction ids held in `TxnTable` local state (`selected`). |
| **Bulk-action bar** | The `jim-bulk-bar` region in `src/ui/widgets/TxnTable.tsx:237-255`. |

## Open questions

- **OQ-01** When type bulk-edit flips a row from expense to income (or vice versa), the row is now categorised as the opposite "kind". The user almost certainly wants to recategorise too (you don't recategorise a "Groceries" expense as a "Groceries" income). Should the modal surface a soft warning when the user picks a type change without also picking a category? Proposed default: warn but allow.
- **OQ-02** Should the category dropdown also offer "Add new category…" inline (matching the existing CategoriesPanel UX), or is selecting from existing categories sufficient for v1? Proposed default: existing only; users add categories from the side panel first.
- **OQ-03** When "Unlink affected pairs and apply" is chosen, should the unlinked partner halves get a visible `Notice` ("3 transfer pairs unlinked")? Proposed default: yes.
- **OQ-04** Should the bulk-edit button be hidden (vs disabled) when only one row is selected? Bulk edit on a single row is operationally equivalent to clicking the row (which opens the single-row modal). Proposed default: keep visible — single-row selection is the same friction either way.
- **OQ-05** Audit trail: do we want a row-level history table now, since bulk operations make per-row diffs harder to reconstruct from `updated_at` alone? Proposed default: out of scope; defer until users ask for an undo log.
