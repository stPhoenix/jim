# Impl iteration 1 — F01 bulk-apply-primitive

## Summary

Added `bulkUpdate` and `bulkApplyTypeChange` to `TransactionsAdapter`, each wrapping its body in `db.transaction`. Added a pure preflight helper `classifyBulkSelection` that partitions ids into clean / paired-conflicts / category-paired given the fields the user wants to mutate. Extended `FinanceDb.transaction` to be re-entrant via a depth counter so the F03 outer transaction can wrap the F01 inner ones without SQLite errors.

## Files touched

- `src/db/financeDb.ts` — `transaction` / `transactionAsync` re-entrant via depth counter (outer BEGIN/COMMIT only; inner calls just propagate errors).
- `src/transactions/types.ts` — exported `BulkUpdatePatch` (`Pick<TransactionPatch, 'category' | 'account_id'>`) and `TxnTargetType`.
- `src/transactions/transactionsAdapter.ts` — new `bulkUpdate(ids, patch)` and `bulkApplyTypeChange(ids, target)` methods.
- `src/transactions/bulkEditPreflight.ts` — new pure module exporting `classifyBulkSelection` + types.
- `src/transactions/index.ts` — re-exports new types/helpers.

## Tests added or updated

- `tests/unit/transactions/transactionsAdapter.bulk.test.ts` — covers AC1 (sign-flip + magnitude preserved), AC2 (rollback inside transaction), AC3 (`@ts-expect-error` on forbidden fields), AC5 (soft-deleted rows patched), AC6 (1000-row perf budget), nested-transaction atomicity (FinanceDb extension).
- `tests/unit/transactions/bulkEditPreflight.test.ts` — covers AC4 (every fields × status combo) plus orphan/empty/unknown-id edge cases.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- **FinanceDb re-entrancy.** `feature.md` notes "sql.js nested BEGIN/COMMIT is a no-op savepoint at the top — confirm during impl." Confirmed false: sql.js raises "cannot start a transaction within a transaction" on nested `BEGIN`. Resolved by giving `FinanceDb.transaction` a depth counter so only the outermost call emits BEGIN/COMMIT/ROLLBACK; nested calls just propagate errors. Atomicity contract is preserved (any inner throw bubbles to the outer ROLLBACK). This is a strict prerequisite for F01-AC2 and F03-AC7 to coexist.
- **`bulkApplyTypeChange` implementation.** Used a single `SELECT … WHERE id IN (…) AND sign-mismatch` followed by a single `UPDATE … WHERE id IN (…)` instead of a per-row prepared statement loop suggested in the impl notes. Functionally equivalent (still inside one transaction, still skips already-correct rows) and avoids reaching past `FinanceDb`'s public surface for `prepare`/`changes`. Result count is `flippable.length`, which matches the documented "skip already-correct rows" semantics.

## Assumptions

- `BulkUpdatePatch = Pick<TransactionPatch, 'category' | 'account_id'>` is the right shape. `original_amount` / `original_currency` aren't on `TransactionPatch` at all, so a forbidden field is already a TS error — `@ts-expect-error` proves it.
- Soft-deleted rows are intentionally patched the same as live rows; FR-09 (the wiring-level AC) plus F01-AC5 both demand this.

## Open questions

- **F01-OQ-01** Resolved (default kept): two narrow methods, the caller composes them inside one outer `db.transaction`.
- **F01-OQ-02** Confirmed: bulk edit never mutates the dedup-hash inputs, so no duplicate-id detection is needed in the preflight.
