# Impl iteration 1 — F25 transfers-section

## Summary

Pure `shapeTransferRows(classified, accountNames, amountInMain)` returns one `TransferRow` per `transfer_id` (from = negative side, to = positive side). `TransfersSection` renders a sortable table (date / from / to / status). Status column uses the same badge tokens as the main txn table. Empty state surfaces "No transfers in current range." Wired into `FinanceViewBody` via `slots.transfersSection`. Click on a paired row opens the F26 edit-pair-or-unlink prompt (interim `window.confirm`).

## Files touched

- `src/transfers/transferRows.ts` — pure shaper.
- `src/transfers/index.ts` — re-export.
- `src/ui/widgets/TransfersSection.tsx` — sortable table.
- `src/ui/dashboard/FinanceViewBody.tsx` — extends snapshot + slot wiring.

## Tests added or updated

- `tests/unit/transfers/transferRows.test.ts` — paired (from/to + amounts), orphan (to=null), invalid (reasons exposed).

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC4 row-click currently opens an interim `window.confirm` prompt (F26's full edit-pair-or-unlink modal lands next).

## Assumptions

- Negative half exists in every paired group (validated upstream by F16's `same-sign` rule).

## Open questions

OQ-06 resolved upstream — section always shows transfers regardless of accounts filter.
