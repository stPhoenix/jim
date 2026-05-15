# F01 — Adapter bulk-apply + paired-row preflight

## Purpose

Provide the pure domain primitives that bulk edit needs: an atomic bulk-apply path inside `TransactionsAdapter` (for category and account loops + a dedicated sign-flip method that bypasses `FORBIDDEN_PATCH_FIELDS`), and a pure helper that classifies a selection into "safe to apply" vs "would violate a transfer-pair invariant if account/type changes". Covers [FR-07](../../context.md#functional-requirements), [FR-13](../../context.md#functional-requirements), the domain half of [FR-05](../../context.md#functional-requirements) and [FR-10](../../context.md#functional-requirements).

## Scope

In scope:
- New method on `TransactionsAdapter` (proposed `bulkApplyTypeChange(ids: readonly string[], target: 'income' | 'expense'): { flipped: number }`) that flips `Math.sign(original_amount)` for each id whose current sign disagrees with `target`, inside a single `db.transaction`. Skips already-correct rows. Bumps `updated_at` only on flipped rows.
- New method `bulkUpdate(ids: readonly string[], patch: Pick<TransactionPatch, 'category' | 'account_id'>): { updated: number }` that wraps a `for` loop over the existing `update()` inside a single `db.transaction`. Empty `patch` returns `{ updated: 0 }` and does no work. Forbidden fields (`original_amount`, `original_currency`) cannot appear by type construction.
- New pure helper `classifyBulkSelection(ids, txnsById, transferStatusById, fields)` that, given the fields the user wants to change (`{ category?: true; account?: true; type?: true }`), returns:
  - `clean: readonly string[]` — ids safe to patch directly,
  - `pairedConflicts: ReadonlyArray<{ id: string; transfer_id: string; reasons: ('account' | 'type')[] }>` — paired halves whose pair invariants would break,
  - `categoryPaired: ReadonlyArray<{ id: string; transfer_id: string }>` — paired halves where the category change should also propagate to the partner half (matches `applyTxnPairEdit` behaviour).
- Vitest tests covering: sign-flip happy path, no-op when target sign already correct, `bulkUpdate` with both fields, `bulkUpdate` rollback on a forced failure, preflight classification on every status × field combination, deleted rows are still patched.

Out of scope:
- The modal, the button, and any plugin wiring (those land in F02 / F03).
- A general bulk-patch beyond category + account + sign — date / description / amount magnitude / currency stay single-row only.
- Adapter-level confirmation, prompting, or `Notice` — pure data layer.

## Acceptance criteria

1. `bulkApplyTypeChange` flips sign only on rows whose current `Math.sign(original_amount)` disagrees with the target; magnitude (`Math.abs`) is preserved bit-for-bit. _(traces [FR-05](../../context.md#functional-requirements))_
2. `bulkApplyTypeChange` and `bulkUpdate` each open exactly one `db.transaction` for the whole call; a thrown error inside the loop rolls back every write. _(traces [FR-07](../../context.md#functional-requirements))_
3. `bulkUpdate` accepts only `category` and `account_id`; passing `original_amount` or `original_currency` is impossible by type construction (covered by a `// @ts-expect-error` test). _(traces [FR-13](../../context.md#functional-requirements))_
4. `classifyBulkSelection({type: true})` lists every paired half in `pairedConflicts` with `'type'` in `reasons`. `classifyBulkSelection({account: true})` lists every paired half with `'account'` in `reasons`. `classifyBulkSelection({category: true})` puts paired halves in `categoryPaired`, not in `pairedConflicts`. _(traces [FR-10](../../context.md#functional-requirements))_
5. Already-deleted rows in the selection are treated identically to live rows — same SQL UPDATE, same `updated_at` bump. _(traces FR-09; F01 only owns the SQL primitive — the wiring asserts UI-level behaviour.)_
6. Performance budget: an in-memory sql.js DB with 1 000 rows applies `bulkUpdate` with both fields in under 250 ms in the Vitest harness. _(traces [NFR-01](../../context.md#non-functional-requirements))_
7. All new types are strict (`readonly`, no `any`, no `enum`); patch shape is a `type` alias derived from `TransactionPatch`. _(traces [NFR-05](../../context.md#non-functional-requirements))_

## Dependencies

None — this is the leaf feature.

Linked context: [../../context.md](../../context.md) (Scope, Actors, Constraints).

## Implementation notes

- Adapter file to extend: existing `src/transactions/transactionsAdapter.ts` (see `TransactionsAdapter` class). Adhere to the [sql.js / SQLite section in code-style.md](../../../../standards/code-style.md) — prepared statements, free in `finally`, single `db.transaction` wrapping multi-row mutations.
- Sign-flip SQL must bypass the existing `FORBIDDEN_PATCH_FIELDS` guard. Plan: emit a direct `UPDATE transactions SET original_amount = -original_amount, updated_at = ? WHERE id IN (...) AND sign(original_amount) <> ?`. SQLite has no native `sign()` — use a `CASE WHEN original_amount < 0 THEN -1 ELSE 1 END` expression.
- Preflight helper lives next to the adapter as a pure module — proposed path `src/transactions/bulkEditPreflight.ts`. The helper takes plain data, no `FinanceDb`, so it can be unit-tested without sql.js. Aligns with the layer rule in [code-style.md "Imports & Module Boundaries"](../../../../standards/code-style.md).
- Tests mirror tree: `tests/unit/transactions/transactionsAdapter.bulk.test.ts` and `tests/unit/transactions/bulkEditPreflight.test.ts`. Follow the Vitest patterns documented in [tech-stack.md "Testing"](../../../../standards/tech-stack.md) — in-memory sql.js DB per test, no fake clock unless needed.
- Per the [best-practices.md "Framework First"](../../../../standards/best-practices.md) rule, do not reinvent transaction batching — reuse `FinanceDb.transaction`. Likewise reuse `computeTxnId`-style determinism only where relevant (not applicable to updates).

## Open questions

- **F01-OQ-01** Should `bulkApplyTypeChange` accept a single combined patch object (with optional `targetType`) or stay split from `bulkUpdate`? Proposed default: keep split — two narrower methods are easier to test and read, and the caller (F03) composes them inside one outer `db.transaction`.
- **F01-OQ-02** Should the preflight helper also detect "would create a duplicate id" scenarios? Bulk edit never mutates the dedup-hash inputs (date/amount/currency/description/account), so no — confirm and document in the JSDoc.
