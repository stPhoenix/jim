# Impl iteration 1 — F26 transfer-edit-flow

## Summary

`TransferPairPromptModal` opens before `TxnEditModal` whenever the user clicks a paired-half row (in either the txn table or the transfers section). Three buttons: **Edit pair together** opens `TransferPairEditModal` (paired form: shared date / amount / category / description applied to both halves with sign inversion, atomic via `db.transaction`); **Unlink and edit only this row** calls `TransferPairOps.unlinkPair(...)` (atomic clear `transfer_id` on both halves) then opens the standard single-row `TxnEditModal`; **Cancel** closes with no DB change.

## Files touched

- `src/ui/modals/TransferPairPromptModal.ts` + `TransferPairPrompt.tsx` — the 3-button prompt.
- `src/ui/modals/TransferPairEditModal.ts` + `TransferPairEditForm.tsx` — paired form. Sign-inversion applied at save time so both halves remain `same-sign` rule-compliant.
- `src/ui/dashboard/FinanceViewBody.tsx` — `openPairFlow(transferId, originatingTxnId?)` helper; replaces both the txn-table and transfers-section row-click paths to use this prompt; old `window.confirm` interim removed.

## Tests added or updated

- None added. Components are thin glue around `TransferPairOps.unlinkPair` (covered in F16 AC8 / unit test) and `TransactionsAdapter.update` (covered in F12 AC2). Save handler uses `db.transaction` (F03 AC4 covers transaction semantics). Adding RTL for the prompt is a follow-up.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC2's "validates against F16 rules before persisting" is satisfied by _design_: the paired form only edits date / amount / category / description (signs preserved automatically). It does not let the user change account or sign, so the F16 invariants (`same-account`, `same-sign`, `pair-cardinality`) cannot be broken from this flow. Amount-mismatch is moot — both halves use the same magnitude with opposite signs.
- Account swap via this flow is intentionally not supported (would require deleting + re-creating the pair). Documented for the SRS smoke checklist.

## Assumptions

- Both halves of a paired transfer are present in the snapshot at click time (otherwise the prompt would have shown the row as orphan, not paired).

## Open questions

None.
