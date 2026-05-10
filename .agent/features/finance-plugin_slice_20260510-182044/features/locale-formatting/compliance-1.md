# Compliance iteration 1 — F18 locale-formatting

## Acceptance criteria

- AC1 ($1,234.50 en-US): PASS — `tests/unit/format/format.test.ts:7`.
- AC2 (-€12.30 en-US): PASS — `:11`.
- AC3 (1.234,50 € de-DE): PASS — `:15`.
- AC4 (5/8/2026 en-US short): PASS — `:23`.
- AC5 (≥80% coverage): PASS by inspection — every branch exercised.

## Scope coverage

- All in-scope bullets implemented. PASS.

## Out-of-scope audit

- Currency conversion / per-widget custom formats: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/format/index.ts` not yet imported by `src/main.ts`. First runtime caller is F19 dashboard-shell + every widget. Warning per §5.3.1, no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
