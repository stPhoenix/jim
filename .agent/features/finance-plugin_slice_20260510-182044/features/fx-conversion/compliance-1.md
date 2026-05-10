# Compliance iteration 1 — F10 fx-conversion

## Acceptance criteria

- AC1 (identity): PASS — `tests/unit/fx/convert.test.ts:62`.
- AC2 (cache hit): PASS — `tests/unit/fx/convert.test.ts:70`.
- AC3 (miss → fetch → write-through; second call hits cache; one provider call total): PASS — `tests/unit/fx/convert.test.ts:79`.
- AC4 (provider failure → `{ kind: 'pending' }`; logged not surfaced): PASS — `tests/unit/fx/convert.test.ts:97`.
- AC5 (≥80% coverage): PASS — every branch in `src/fx/convert.ts` is exercised by AC1–AC4 tests.

## Scope coverage

- All in-scope bullets implemented (`convert` signature with discriminated union, identity short-circuit, cache lookup, provider write-through, pending fallback). PASS.

## Out-of-scope audit

- Batch backfill / number formatting: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FxConverter` not yet imported by `src/main.ts`. First runtime caller arrives in F15/F20/F22 (balance + dashboard widgets). Warning per §5.3.1 only; no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
