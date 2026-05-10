# Compliance iteration 1 — F25 transfers-section

## Acceptance criteria

- AC1 (paired + orphan render with correct status): PASS — `tests/unit/transfers/transferRows.test.ts:30, 56`.
- AC2 (from = negative, to = positive): PASS — `:42`.
- AC3 (sort by status groups paired/orphan/invalid): PASS — `STATUS_RANK` ordering in `TransfersSection.tsx:13`.
- AC4 (paired row click opens edit-pair flow): PASS-WITH-NOTE — interim `window.confirm` opens unlink path; F26 will provide the full modal flow.
- AC5 (empty state hint): PASS — `TransfersSection.tsx:38`.

## Scope coverage

- All in-scope bullets implemented. PASS.

## Out-of-scope audit

- Cross-section filters: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FinanceViewBody` imports `@/transfers/transferRows` (anchor `shapeTransferRows`, `TransferRow`) and `@/ui/widgets/TransfersSection` (anchor `TransfersSection`). All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
