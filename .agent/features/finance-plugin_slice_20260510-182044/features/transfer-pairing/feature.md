# F16 — Transfer pairing engine

## Purpose

Detect and validate transfer pairs by `transfer_id`, expose `paired` / `orphan` / `invalid` status, and atomically soft-delete both halves. Covers [FR-29 / FR-30 / FR-31 / FR-32 / FR-33 / FR-38](../../context.md#transfers); contributes to [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- `classifyTransfers(txns[], convert): Map<transferId, { status, halves[] }>` where `status ∈ 'paired' | 'orphan' | 'invalid'` and reasons for `invalid` enumerated.
- Validation per FR-31: exactly two non-deleted halves, different `account_id`, opposite signs of `original_amount`, `amount_in_main` within 1 % tolerance, dates within 7 days.
- `softDeleteTransferPair(transferId)` — wraps adapter calls in `BEGIN`/`COMMIT`.
- Helper sets `transferStatusByTxnId(txns)` consumed by the table and pies/cashflow exclusion logic.

Out of scope:

- Edit-pair-or-unlink prompt UI (delivered by [F26](../transfer-edit-flow/feature.md)).
- Transfers section table UI (delivered by [F25](../transfers-section/feature.md)).
- Hard delete (covered by retention sweep in [F17](../retention-sweep/feature.md)).

## Acceptance criteria

1. Two txns sharing `transfer_id`, on different accounts, signs `+100` / `-100`, same date, same currency → `paired`.
2. Two txns sharing `transfer_id` on same account → `invalid` with reason `same-account`.
3. Two txns with same sign → `invalid` with reason `same-sign`.
4. Pair where `amount_in_main` differs by 2 % → `invalid` with reason `amount-mismatch`.
5. Pair where dates differ by 8 days → `invalid` with reason `date-gap`.
6. Single txn with non-empty `transfer_id` → `orphan`.
7. Three txns sharing one `transfer_id` → `invalid` with reason `pair-cardinality`.
8. `softDeleteTransferPair('t-2026-05-10-001')` soft-deletes both halves; subsequent dashboard refresh shows neither in default views, and the operation is wrapped in a single transaction (verified by single `dirty` flag flip).
9. Pure-logic Vitest coverage ≥ 80 %.

## Dependencies

- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F10 — fx-conversion](../fx-conversion/feature.md)

## Implementation notes

- Validation rules per [SRS §5.5](../../../../srs/finance-plugin.md) and [context.md — Transfers](../../context.md#transfers).
- Multi-statement mutation rule per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite) (`BEGIN`/`COMMIT`).
- Test conventions per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).

## Open questions

- None feature-specific. Note: per FR-33 (updated 2026-05-10), `classifyTransfers` is now invoked by [F13 csv-import](../csv-import/feature.md) pre-insert; non-orphan failures abort the import. Adapter behaviour is unchanged.
