# Impl iteration 1 — F06 accounts-adapter

## Summary

Built `AccountsAdapter` (typed CRUD) over a new `accounts` table introduced by migration v1. Schema includes `primary_currency` (NOT NULL) per OQ-04. All mutations go through prepared statements with positional params; ids are stable UUIDs so renames never affect linked txns.

## Files touched

- `src/accounts/types.ts` — `Account`, `CreateAccountInput`, `ListAccountsOptions`.
- `src/accounts/migration.ts` — `ACCOUNTS_MIGRATION` (version 1) creating the `accounts` table + index on `archived_at`.
- `src/accounts/accountsAdapter.ts` — `create / rename / setColor / setPrimaryCurrency / archive / unarchive / list / get / findByName`. ID generator + clock are injectable for deterministic tests.
- `src/accounts/index.ts` — boundary re-exports.
- `src/db/migrations.ts` — `MIGRATIONS` now `[ACCOUNTS_MIGRATION]`.
- `src/db/financeDb.ts` — relaxed `all<T>` / `get<T>` generics from `T extends Record<string, SqlValue>` to plain `T` so adapters can use rich row interfaces (with `null` fields) without casting.

## Tests added or updated

- `tests/unit/accounts/accountsAdapter.test.ts` — covers AC1 (create/get round-trip), AC2 (rename + updated_at + id stability), AC3 (duplicate names allowed, distinct ids), AC4 (archive/unarchive list filtering with/without `includeArchived`), AC5 (SQL injection through name is neutralised by prepared statements), plus setColor/setPrimaryCurrency round-trip and findByName behaviour.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- ID generation uses `crypto.randomUUID()` when available, with a deterministic fallback; nothing in the feature spec mandates a specific id format. Tests override with a counter for stability.
- `findByName(name)` added as a convenience for F13's auto-discovery flow. Not mentioned in scope but trivially derivable from `list()` — single-line addition saves churn in F13.

## Assumptions

- Electron renderer exposes `crypto.randomUUID` (true since Chromium 92).

## Open questions

None — OQ-04 already resolved upstream.
