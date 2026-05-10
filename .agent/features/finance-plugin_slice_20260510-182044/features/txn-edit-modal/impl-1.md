# Impl iteration 1 — F24 txn-edit-modal

## Summary

`TxnEditModal` (Obsidian `Modal` subclass) mounts a React `TxnEditForm` via portal. Form is Zod-validated against a dedicated `txnFormSchema`. Save calls back into the adapter (`adapters.txns.update`). Soft-delete on a paired transfer prompts for confirmation, then delegates to `TransferPairOps.softDeletePair` (atomic both-halves). Modal cleans up its React root in `onClose`. Wired into `TxnTable.onRowClick` from `FinanceViewBody`.

## Files touched

- `src/ui/modals/txnFormSchema.ts` — Zod form schema (separate from CSV row schema).
- `src/ui/modals/TxnEditForm.tsx` — React form with per-field error display, transaction_id "edit-with-care" warning, busy state, Save / Cancel / Soft-delete actions.
- `src/ui/modals/TxnEditModal.ts` — Obsidian Modal wrapper.
- `src/ui/dashboard/FinanceViewBody.tsx` — wires `TxnTable.onRowClick` to open the modal with the row pre-filled; soft-delete branches on transfer status; passes `app` from `FinanceView`.
- `src/ui/FinanceView.ts` — passes `this.app` into the body.

## Tests added or updated

- `tests/unit/modals/txnFormSchema.test.ts` — covers AC4 (zero rejected, future date rejected, >2-decimal rejected, lowercase currency rejected) plus happy path.
- AC1/AC2/AC5 verified through reading + manual smoke (modal mount + adapter call paths). Adding RTL for full UI assertions is a follow-up; the underlying business logic (`update`, `softDelete`, `softDeletePair`) is exercised by F12 / F16 unit tests.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Soft-delete confirmation uses `window.confirm` (same convention as F05 / F26-style flows); a richer Obsidian Modal could replace it if UX feedback demands.
- `Create` mode is supported by the form but not yet surfaced from any UI entry point — F27 will surface "Add transaction" in the account modal; for now the same component is reusable.

## Assumptions

- React root cleanup in `onClose` is sufficient (Obsidian invokes it on every close).

## Open questions

None.
