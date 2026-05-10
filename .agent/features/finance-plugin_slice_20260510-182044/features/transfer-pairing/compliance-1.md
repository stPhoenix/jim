# Compliance iteration 1 — F16 transfer-pairing

## Acceptance criteria

- AC1 (paired): PASS — `tests/unit/transfers/classifyTransfers.test.ts:25`.
- AC2 (same-account): PASS — `:33`.
- AC3 (same-sign): PASS — `:43`.
- AC4 (amount-mismatch): PASS — `:53`.
- AC5 (date-gap): PASS — `:63`.
- AC6 (orphan): PASS — `:73`.
- AC7 (pair-cardinality): PASS — `:79`.
- AC8 (atomic soft-delete pair): PASS — `tests/unit/transfers/transferPairOps.test.ts:48`.
- AC9 (≥80% coverage): PASS — every status branch and every reason exercised.

## Scope coverage

- All in-scope bullets implemented (`classifyTransfers`, validation per FR-31, `softDeleteTransferPair`, `transferStatusByTxnId`). PASS.

## Out-of-scope audit

- Edit-pair UI (F26), section table (F25), hard-delete (F17): CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

Not yet imported by `src/main.ts`. First runtime caller is F13 (csv-import) for pre-insert classification, plus F25/F26. Warning per §5.3.1, no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
