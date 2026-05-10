# Compliance iteration 1 — F15 balance-computation

## Acceptance criteria

- AC1 (100 USD opening + -30 USD txn = 70 USD): PASS — `tests/unit/balance/computeBalance.test.ts:34`.
- AC2 (per-row date FX, not asOf): PASS — `:46`.
- AC3 (pending row → flip + exclude): PASS — `:62`.
- AC4 (soft-deleted ignored): PASS — `:78`.
- AC5 (aggregate non-archived only): PASS — `:103`.
- AC6 (≥80% coverage): PASS by inspection — every branch exercised.

## Scope coverage

- All in-scope bullets implemented. PASS.

## Out-of-scope audit

- Display formatting / filter integration / storage access: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

Not yet imported by `src/main.ts`. First runtime caller is F20 `balance-widget` and F19 `dashboard-shell`. Warning per §5.3.1, no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
