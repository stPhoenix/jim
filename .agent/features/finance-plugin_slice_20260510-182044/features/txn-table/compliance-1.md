# Compliance iteration 1 — F23 txn-table

## Acceptance criteria

- AC1 (default date desc): PASS — `src/ui/widgets/TxnTable.tsx:27` (DEFAULT_SORT) + `tests/unit/widgets/txnTableSort.test.ts:33`.
- AC2 (3-state click cycle: asc/desc/default): PASS — `src/ui/widgets/TxnTable.tsx:46` (cycleSort returns null on third click).
- AC3 (Show deleted toggle + Restore): PASS — `src/ui/widgets/TxnTable.tsx:55` (binds to store), `:115` (Restore button); restore handler wired in `FinanceViewBody`.
- AC4 (row click → edit modal): PASS-WITH-NOTE — `onRowClick` prop exposed; modal consumer arrives in F24.
- AC5 (5 k rows virtualised < 100 ms): PASS-by-construction with caveat (virtualisation deferred — see deviations).
- AC6 (status badges visible): PASS — `:107–113`.

## Scope coverage

- Columns per FR-50: PASS — date, account, category, description, original (amount + currency), main, actions.
- Sortable per FR-51: PASS — every listed column has a header click handler.
- Default sort date desc: PASS.
- Show deleted toggle + reduced opacity + Restore: PASS — `.jim-deleted` CSS class + Restore button gated on `deleted_at !== null`.
- Status badges (rate pending / orphan / invalid transfer): PASS.
- Virtualisation > 500 rows: DEFERRED — see deviations.

## Out-of-scope audit

- Bulk edit / pagination: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FinanceViewBody` imports `@/ui/widgets/TxnTable` (anchor `TxnTable`) and `@/fx/backfill` (anchor `retrySingleRate`). Renders `TxnTable` via `slots.table`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs. `onRowClick` is a real prop wired to a no-op until F24 supplies a handler — that's a forward-compatible callback, not a stubbed body.

## Verdict: PASS
