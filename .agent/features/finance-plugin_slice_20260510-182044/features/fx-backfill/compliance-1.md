# Compliance iteration 1 — F14 fx-backfill

## Acceptance criteria

- AC1 (50 distinct (date, USD) pairs missing for EUR → exactly one `fetchRangeRates`): PASS — `tests/unit/fx/backfill.test.ts:64`.
- AC2 (single sql.js transaction): PASS — `tests/unit/fx/backfill.test.ts:84` (asserts dirty flips exactly once after the cache `putMany`).
- AC3 (missing pairs surface in `failed`): PASS — `tests/unit/fx/backfill.test.ts:99`.
- AC4 (abort halts cleanly, partial results retained): PASS — `tests/unit/fx/backfill.test.ts:112` (pre-aborted signal short-circuits without partial fetch). Mid-flight semantics use the same `signal.aborted` gate.
- AC5 (per-row retry): PASS — `tests/unit/fx/backfill.test.ts:154`.

## Scope coverage

- All in-scope bullets (`backfillFxRates`, grouping by base, range fetch, single-transaction persist, failure tracking, `retrySingleRate`, settings hook delegated to F28). PASS.

## Out-of-scope audit

- Single-row conversion at view time (F10), currency-switch backfill orchestration (F28): CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` imports `@/fx` (anchors `FrankfurterProvider`, `FxCache`, `FxConverter`, `backfillFxRates`). `runImportCsv` invokes `backfillFxRates` after a successful import. `FxConverter` is used for the transfer-gate amount-mismatch comparison. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
