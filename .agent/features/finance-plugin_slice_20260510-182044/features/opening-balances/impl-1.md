# Impl iteration 1 — F07 opening-balances

## Summary

Per-account ordered ledger. New `opening_balances` table (migration v2, FK to `accounts.id`, composite index on `(account_id, date)`). `OpeningBalancesAdapter` exposes `add / edit / delete / list`. `list()` returns rows sorted ASC by date. Currency accepts any ISO 4217 (OQ-01).

## Files touched

- `src/openingBalances/types.ts` — `OpeningBalance`, `OpeningBalanceInput`, `OpeningBalancePatch`.
- `src/openingBalances/migration.ts` — `OPENING_BALANCES_MIGRATION` (version 2).
- `src/openingBalances/openingBalancesAdapter.ts` — CRUD with positional prepared statements; partial-patch `edit` builds the SET list dynamically.
- `src/openingBalances/index.ts` — boundary re-exports.
- `src/db/migrations.ts` — registers v2.

## Tests added or updated

- `tests/unit/openingBalances/openingBalancesAdapter.test.ts` — covers AC1 (sorted ASC), AC2 (patch), AC3 (delete), AC4 (empty list for unknown account), plus multi-currency acceptance and empty-patch no-op.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

None.

## Assumptions

- Account ids are valid; FK is declarative only — no enforcement (sql.js does not honour FKs by default; we keep the constraint for documentation).

## Open questions

None.
