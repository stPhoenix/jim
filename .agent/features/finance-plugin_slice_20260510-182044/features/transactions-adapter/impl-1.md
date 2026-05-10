# Impl iteration 1 — F12 transactions-adapter

## Summary

Migration v4 creates `transactions` (with all required indexes + partial unique on `transaction_id`). `computeTxnId` is a pure 64-bit FNV-1a hash over a normalized `(date | original_amount.toFixed(2) | original_currency | description.trim() | account_id)` canonical string — sync, deterministic, collision-safe at personal-finance scale. `TransactionsAdapter` exposes `insert / insertOrIgnore / update / softDelete / restore / hardDelete / get / list`. Updates explicitly forbid mutation of `original_amount` and `original_currency`. Insert rejects zero amounts.

## Files touched

- `src/transactions/types.ts` — `Transaction`, `TransactionInput`, `TransactionPatch`, `TransactionFilters`.
- `src/transactions/migration.ts` — `TRANSACTIONS_MIGRATION` (v4) + 5 indexes + partial unique.
- `src/transactions/computeTxnId.ts` — sync 64-bit FNV-1a; normalises whitespace and amount precision.
- `src/transactions/transactionsAdapter.ts` — full CRUD; `list(filters)` uses prepared `IN (?, ?, …)` placeholders; sorts `date DESC, id DESC`.
- `src/transactions/index.ts` — boundary re-exports.
- `src/db/migrations.ts` — registers v4.

## Tests added or updated

- `tests/unit/transactions/computeTxnId.test.ts` — determinism, field-by-field invalidation, whitespace normalization, output format `[0-9a-f]{16}`.
- `tests/unit/transactions/transactionsAdapter.test.ts` — covers AC1 (insert+id match), AC2 (update+timestamp), AC3 (forbidden field rejection), AC4 (softDelete + list filtering), AC5 (restore), AC6 (hardDelete), AC7 (insertOrIgnore idempotency), plus zero-amount rejection and a multi-filter list query.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- **Hash uses FNV-1a 64-bit, not SHA-256** — sync API + 16-char hex id keeps the type ergonomic and dedup-quality is more than sufficient at single-vault scale. SRS allows any deterministic hash.
- `insertOrIgnore` added (not in scope text) as the canonical idempotent surface for F13's CSV-import dedup. Removes the need for F13 to call `get(id)` itself before each insert.

## Assumptions

- `original_amount` always has ≤ 2 fractional digits (enforced by F04's CSV schema). `toFixed(2)` is therefore lossless.

## Open questions

None.
