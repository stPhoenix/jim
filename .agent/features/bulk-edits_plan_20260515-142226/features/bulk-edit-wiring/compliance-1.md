# Compliance iteration 1 — F03 bulk-edit-wiring

## Acceptance criteria

- AC1 (Bulk edit button immediately before Delete; click fires `onBulkEdit`): PASS — `src/ui/widgets/TxnTable.tsx` `jim-bulk-bar` renders `{props.onBulkEdit && <button className="jim-bulk-edit">…</button>}` before the existing Delete button; `handleBulkEdit` calls `props.onBulkEdit(props.rows.filter(r => selected.has(r.id)))`.
- AC2 (button `aria-label` includes live selection count): PASS — `aria-label={\`Bulk edit ${selected.size} selected transactions\`}`.
- AC3 (success path closes modal, clears selection, refreshes snapshot, surfaces success `Notice` with affected count): PASS — `FinanceViewBody.handleBulkEdit` modal `onSubmit`: `commitBulkEdit` → `setSelectionResetToken(n => n+1)` → `refresh()`; the resolved `onSubmit` returns and `BulkEditModal.onOpen` closes the modal after the awaited submit. `notify('Updated N transactions', 'success')` lives in `commitBulkEdit`. Test: `tests/unit/ui/dashboard/financeViewBody.bulkEdit.test.ts` "AC3 — patches category + account on clean selection; notify fires with affected count".
- AC4 (soft-deleted rows patched the same as live rows; `updated_at` bumps): PASS — `commitBulkEdit` does not filter on `deleted_at`; the underlying `bulkUpdate` / `bulkApplyTypeChange` honour FR-09 (F01 already proven). Test: "AC4 — soft-deleted rows are patched and updated_at bumps".
- AC5 (paired-half handling): PASS — unlink path calls `pairOps.unlinkPair` per unique `transfer_id` before applying; skip path filters out paired ids and reports `skippedRows`. Tests: "AC5 unlink — account change unlinks paired pair before applying; both halves patched"; "AC5 skip — paired halves omitted from working set; skippedRows reported".
- AC6 (category propagation across paired half partner without fallback): PASS — `commitBulkEdit` walks `preflight.categoryPaired` and expands `workingIds` via `transferHalvesById`. Test: "AC6 — category bulk-edit on a paired half propagates to partner without fallback".
- AC7 (one outer `db.transaction`; rollback on failure): PASS — `commitBulkEdit` wraps unlink + bulkUpdate + bulkApplyTypeChange in `db.transaction(...)`. `FinanceDb.transaction` is now re-entrant (F01 deviation) so the inner adapter transactions don't conflict. Test: "AC7 — atomic: a failure during commit rolls back unlink + patch".
- AC8 (`txn.bulkEdit` info log with required fields, no PII): PASS — `commitBulkEdit` calls `logger.info('txn.bulkEdit', { count, fields, unlinkedPairs, skippedRows, durationMs })`. Test: "AC8 — logs structured txn.bulkEdit at info; no PII fields" asserts the line contains `[info]`, `txn.bulkEdit`, `"fields":["category"]`, and **no** transaction descriptions or amounts.
- AC9 (Cancel path: no adapter call, selection intact, no log): PASS — the modal's `onCancel` only invokes `BulkEditModal.cancel()` which closes the modal; no path through `commitBulkEdit` runs. Selection is cleared exclusively by `setSelectionResetToken(n => n+1)` inside the success branch of `onSubmit`. `logger.info('txn.bulkEdit', …)` lives only inside `commitBulkEdit`. Argued by code path; no test asserts it directly because the relevant code never runs on cancel.
- AC10 (Storybook gains selection-preloaded composed variant): PASS — `src/ui/ComposedDashboard.stories.tsx` adds `populated-with-selection` mode and `PopulatedWithSelection` story; `TxnTable.tsx` accepts `initialSelected: ReadonlySet<string>` to seed the selection at mount. Sibling `TxnTable.stories.tsx` also adds `BulkEdit`, `BulkEditPending`, `BulkEditWithPaired` variants.

## Scope coverage

- In scope "Edit `TxnTable.tsx` — `onBulkEdit` prop + button + click handler that does not clear selection": PASS.
- In scope "Edit `FinanceViewBody.tsx` — `handleBulkEdit` orchestrator + modal open + commit branches + notify + refresh + log": PASS (orchestration thin wrapper, body extracted into `bulkEditCommit.ts`).
- In scope "Update tests + ComposedDashboard story": PASS.

## Out-of-scope audit

- Out of scope "adapter primitives + preflight helper" (F01): CLEAN — no edits to F01 modules in F03 commit (F01 was committed in its own iteration).
- Out of scope "modal & form internals" (F02): CLEAN — no edits to `BulkEditForm`, `BulkEditModal`, or `bulkEditFormSchema`.
- Out of scope "settings tab / undo log": CLEAN.

## QA aggregate

`qa-1.md` verdict: PASS. All four gates (typecheck, lint, tests, build) pass.

## Integration notes

- `src/transactions/bulkEditCommit.ts` is consumed by `FinanceViewBody.tsx` → `FinanceView.ts` → `src/main.ts`; reachable from the declared entry point through the existing chain that the gate's one-hop grep doesn't follow. F03's `### In scope` bullets contain no wiring-regex matches after the path-prefix cleanup, so §5.3.1 emits a warning (verdict unaffected) rather than an INTEGRATION gap. The §5.4 workspace audit will re-verify reachability of every shipped module after this slice lands.

## Verdict: PASS
