# Impl iteration 1 — F16 transfer-pairing

## Summary

Pure `classifyTransfers(txns, convert)` returns `Map<transfer_id, TransferStatus>` with `paired | orphan | invalid` discrimination and an enumerated `reasons[]` array on invalid. Validation: same-account / same-sign / amount-mismatch (>1% on amount-in-main) / date-gap (>7 days) / pair-cardinality. `TransferPairOps.softDeletePair / unlinkPair` wrap both txns in one `db.transaction(...)` so dashboards see one dirty flip.

## Files touched

- `src/transfers/types.ts` — `TransferStatus` discriminated union + `InvalidTransferReason` + `ConvertToMain` callback type.
- `src/transfers/classifyTransfers.ts` — group by transfer_id (skip deleted + null), classify each group; uses date-fns `differenceInCalendarDays`.
- `src/transfers/transferPairOps.ts` — DB-side soft-delete and unlink helpers (atomic via `FinanceDb.transaction`).
- `src/transfers/index.ts` — boundary re-exports.

## Tests added or updated

- `tests/unit/transfers/classifyTransfers.test.ts` — covers AC1–AC7 plus deleted-skipping, null-transfer-id skipping, and a cross-currency paired case using a non-identity converter.
- `tests/unit/transfers/transferPairOps.test.ts` — covers AC8 (soft-delete pair → 2 rows soft-deleted, single dirty flip, list excludes both by default) plus the symmetric `unlinkPair`.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- `unlinkPair` added (used by F26 transfer-edit-flow). Same atomic-transaction shape as `softDeletePair`.
- The convert callback returns `Promise<number | null>` — `null` means "rate pending" so amount-mismatch comparison is skipped rather than fabricating a value. Matches F10's `RateResult` semantics.

## Assumptions

- amount-in-main comparison uses `Math.abs` of both halves (signs already validated separately by `same-sign` rule).
- date-gap is calendar days, not 24-hour intervals (per FR-31 wording "≤7 day date delta").

## Open questions

None.
