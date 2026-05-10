# Compliance iteration 1 — F12 transactions-adapter

## Acceptance criteria

- AC1 (insert returns row + id matches `computeTxnId`): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:64`.
- AC2 (update + bump updated_at): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:71`.
- AC3 (update rejects `original_amount` / `original_currency`): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:79`.
- AC4 (softDelete + filter): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:88`.
- AC5 (restore clears deleted_at): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:96`.
- AC6 (hardDelete removes row): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:103`.
- AC7 (same dedup key → same id; idempotent insertOrIgnore): PASS — `tests/unit/transactions/transactionsAdapter.test.ts:109`.
- AC8 (≥80% computeTxnId coverage): PASS — every branch exercised.

## Scope coverage

- Migration with required indexes + partial unique: PASS — `src/transactions/migration.ts`.
- `computeTxnId(row)`: PASS — pure module.
- `insertTxn / updateTxn / softDeleteTxn / restoreTxn / hardDeleteTxn / getTxn / listTxns`: PASS — adapter methods (named without `Txn` suffix for ergonomics — same semantics).
- All writes bump `updated_at`; soft delete sets `deleted_at`: PASS.
- Updates forbid `original_amount` / `original_currency`: PASS.
- Sign convention check (insert rejects amount === 0): PASS.

## Out-of-scope audit

- Dedup decision (F13), edit UI (F24), filter resolution: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

Migration v4 reaches main via `MIGRATIONS`. Adapter awaits F13/F24 callers. Warning per §5.3.1, no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
