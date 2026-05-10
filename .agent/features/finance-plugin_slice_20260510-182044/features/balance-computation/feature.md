# F15 — Account balance computation

## Purpose

Pure function computing per-account or aggregate balance at a given timestamp by summing opening-balance entries and non-deleted txns up to that time, all converted to main currency. Transfers always counted. Covers [FR-22](../../context.md#accounts) and [FR-35](../../context.md#transfers); contributes to [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- `computeBalance({ accountId?, asOf, mainCurrency, openingBalances, txns, convert }): { balance, ratePending: boolean }`.
- Non-deleted, paired-or-orphan txns all included (transfers contribute to balances).
- Opening balances with `entry.date <= asOf` included.
- For any row whose `convert(...)` returns `{ kind: 'pending' }`, the function returns `ratePending: true` and excludes that row from the sum.
- Aggregate variant: sum across all non-archived accounts.

Out of scope:

- Display formatting (delivered by [F18](../locale-formatting/feature.md)).
- Filter integration — caller supplies `txns` already filtered as needed (call site decides).
- Any storage access — function is pure.

## Acceptance criteria

1. With one opening balance of `100 USD` on `2026-01-01` and a `-30 USD` txn on `2026-01-15`, `asOf = 2026-01-31`, `mainCurrency = USD` returns `{ balance: 70, ratePending: false }`.
2. With main currency `EUR` and a USD→EUR rate cached, the balance is converted using the txn date's rate (not `asOf`).
3. A txn whose convert returns `pending` excludes that row and flips `ratePending: true`.
4. Soft-deleted txns are ignored (caller passes only non-deleted rows; the function does not re-check `deleted_at`, but the contract is documented).
5. Aggregate variant sums only non-archived accounts.
6. Pure-logic Vitest coverage ≥ 80 %.

## Dependencies

- [F07 — opening-balances](../opening-balances/feature.md)
- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F10 — fx-conversion](../fx-conversion/feature.md)

## Implementation notes

- Pure-function discipline per [code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md#imports--module-boundaries) (domain layer).
- Test conventions per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).
- Performance: caller supplies pre-filtered txns; this function is O(n) over the input.

## Open questions

- OQ-01 / OQ-04 — opening-balance currency semantics affect which rate is used for opening entries. Tracked in [context.md](../../context.md#open-questions).
