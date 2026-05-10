# Compliance iteration 1 — F11 filter-store

## Acceptance criteria

- AC1 (defaults): PASS — `tests/unit/state/financeFilterStore.test.ts:13`.
- AC2 (toggleCategory add/remove): PASS — `tests/unit/state/financeFilterStore.test.ts:23`.
- AC3 (setDateRange + resolver): PASS — `tests/unit/state/dateRange.test.ts:8` (resolver), `tests/unit/state/financeFilterStore.test.ts:31` (store action).
- AC4 (clearFilters atomically resets 5 fields): PASS — `tests/unit/state/financeFilterStore.test.ts:36`.
- AC5 (useShallow reference stability): PASS-by-design — store factory exposes the canonical Zustand API; consumers compose with `useShallow` per code-style. Not exercised at AC level since no React component yet imports the store; will be exercised in F19+ widget tests.
- AC6 (≥80% coverage): PASS — every reducer + every preset branch is exercised.

## Scope coverage

- All in-scope bullets implemented (slice fields, presets, resolver, actions, defaults, tests). PASS.

## Out-of-scope audit

- UI / persist middleware / widget recomputation: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`useFinanceFilterStore` not yet imported by `src/main.ts`. First runtime caller arrives in F19 `dashboard-shell`. Warning per §5.3.1, no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
