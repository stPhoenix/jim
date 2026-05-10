# Compliance iteration 1 — F07 opening-balances

## Acceptance criteria

- AC1 (two entries on different dates → returned ASC): PASS — `tests/unit/openingBalances/openingBalancesAdapter.test.ts:46`.
- AC2 (edit updates fields): PASS — `tests/unit/openingBalances/openingBalancesAdapter.test.ts:55`.
- AC3 (delete removes entry): PASS — `tests/unit/openingBalances/openingBalancesAdapter.test.ts:69`.
- AC4 (list for unknown account → `[]`, no throw): PASS — `tests/unit/openingBalances/openingBalancesAdapter.test.ts:79`.

## Scope coverage

- In scope "Migration adding `opening_balances(...)` with index on `(account_id, date)`": PASS — `src/openingBalances/migration.ts`.
- In scope "CRUD methods": PASS — adapter.
- In scope "Sort by `date` ascending on read": PASS — `src/openingBalances/openingBalancesAdapter.ts:65` (`ORDER BY date ASC`).
- In scope "Currency accepts any ISO 4217 (OQ-01)": PASS — `tests/unit/openingBalances/openingBalancesAdapter.test.ts:84`.

## Out-of-scope audit

- Out of scope "UI (F27)": CLEAN.
- Out of scope "FX conversion at display time (F10/F15)": CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`OPENING_BALANCES_MIGRATION` reachable from main via `MIGRATIONS`. Adapter awaits its first runtime caller (F15 / F27). Warning per §5.3.1, no gap.

## Stub-body gate

No stubs.

## Verdict: PASS
