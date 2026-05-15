# Compliance iteration 1 — F01 bulk-apply-primitive

## Acceptance criteria

- AC1 (sign flip / magnitude): PASS — `src/transactions/transactionsAdapter.ts:bulkApplyTypeChange` (SELECT-mismatch → UPDATE `original_amount = -original_amount`); test `transactionsAdapter.bulk.test.ts` "flips expense → income for negative rows; preserves magnitude exactly" + "no-op on rows already on target sign" + "mixed selection only flips the rows whose sign disagrees".
- AC2 (single transaction; rollback): PASS — both bulk methods wrap their body in `this.db.transaction(...)`; tests "rollback on forced failure" (bulkUpdate) and "atomicity: a throw inside an outer transaction rolls back the whole flip" (bulkApplyTypeChange).
- AC3 (category + account_id only; forbidden fields impossible by type): PASS — `BulkUpdatePatch = Pick<TransactionPatch, 'category' | 'account_id'>` in `src/transactions/types.ts`; `transactionsAdapter.bulk.test.ts` "rejects forbidden fields by type construction" with two `@ts-expect-error` assertions.
- AC4 (paired-half classification matrix): PASS — `src/transactions/bulkEditPreflight.ts:classifyBulkSelection`; `bulkEditPreflight.test.ts` covers account-only / type-only / category-only / category+account combinations.
- AC5 (soft-deleted rows patched identically): PASS — `bulkUpdate` delegates to `update()` and `bulkApplyTypeChange` SELECT doesn't filter `deleted_at`; tests "patches soft-deleted rows the same as live rows" + "soft-deleted rows are flipped same as live rows".
- AC6 (1000-row perf < 250 ms): PASS — `transactionsAdapter.bulk.test.ts` "performance: 1000 rows × both fields under 250ms" asserts the budget directly with `performance.now()`.
- AC7 (strict types, readonly, no `any`, no `enum`): PASS — `BulkUpdatePatch` is a `type` alias, `TxnTargetType = 'income' | 'expense'` is a literal union; preflight types use `readonly` arrays; `tsc --noEmit` clean.

## Scope coverage

- In scope "New method `bulkApplyTypeChange(ids, target)`": PASS — `src/transactions/transactionsAdapter.ts`.
- In scope "New method `bulkUpdate(ids, patch)` over category + account_id": PASS — `src/transactions/transactionsAdapter.ts`.
- In scope "Pure helper `classifyBulkSelection`": PASS — `src/transactions/bulkEditPreflight.ts`.
- In scope "Vitest tests for every required path": PASS — see AC pointers above plus `bulkEditPreflight.test.ts`.

## Out-of-scope audit

- Out of scope "modal, button, plugin wiring": CLEAN — none added in F01.
- Out of scope "general bulk-patch beyond category + account + sign": CLEAN — `BulkUpdatePatch` only allows the two fields.
- Out of scope "adapter-level confirmation/prompting/Notice": CLEAN — adapter is silent.

## QA aggregate

`qa-1.md` verdict: PASS. All four gates (typecheck, lint, tests, build) pass.

## Integration notes

- `src/transactions/bulkEditPreflight.ts` is not yet referenced from `src/main.ts`. F01 has no wiring `### In scope` bullets (the feature is a domain leaf), so this is non-blocking per §5.3.1. F03 (bulk-edit-wiring) is the slice that imports `classifyBulkSelection` into `FinanceViewBody` and reaches the entry point through the existing `FinanceView` → `FinanceViewBody` chain.

## Verdict: PASS
