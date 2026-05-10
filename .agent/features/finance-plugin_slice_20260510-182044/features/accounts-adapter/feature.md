# F06 — Accounts adapter

## Purpose

Single typed gate over the `accounts` table: create, rename, set color, archive, list. Stable id linkage so renames never touch txns. Covers [FR-17 / FR-18 / FR-19 / FR-20](../../context.md#accounts).

## Scope

In scope:

- Schema migration adding `accounts(id, name, color, primary_currency, archived_at, created_at, updated_at)` and indexes. `primary_currency` is ISO 4217, NOT NULL.
- `createAccount(name, primaryCurrency, color?)` returning generated id. Default `primaryCurrency` resolution at call site (auto-discovery during CSV import passes the first observed currency for the account; user can override later via [F27](../account-mgmt-modal/feature.md)).
- `renameAccount(id, name)`, `setAccountColor(id, color)`, `setAccountPrimaryCurrency(id, currency)`, `archiveAccount(id)`, `unarchiveAccount(id)`, `listAccounts({ includeArchived })`.
- All mutations bump `updated_at` and mark `FinanceDb.dirty`.

Out of scope:

- Account UI (delivered by [F27](../account-mgmt-modal/feature.md)).
- Auto-discovery from CSV (delivered by [F13](../csv-import/feature.md), invoking `createAccount`).
- Opening balance ledger (delivered by [F07](../opening-balances/feature.md)).
- Aggregation / balance computation (delivered by [F15](../balance-computation/feature.md)).

## Acceptance criteria

1. `createAccount('Chase Checking')` returns a stable id; subsequent reads return that account with default color.
2. `renameAccount(id, 'Chase')` updates `name`, bumps `updated_at`, leaves linked txns unchanged.
3. Renaming to a duplicate name is allowed (no uniqueness constraint on `name`); ids differ.
4. `archiveAccount(id)` sets `archived_at`; `listAccounts()` excludes archived; `listAccounts({ includeArchived: true })` includes them.
5. All mutations are wrapped in prepared statements; raw SQL strings never receive user values.
6. Vitest in-memory tests cover create / rename / archive / unarchive paths.

## Dependencies

- [F03 — persistence](../persistence/feature.md) (DB and migration runner).
- [F02 — logging](../logging/feature.md).

## Implementation notes

- Adapter rule per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite): UI / stores never call `db.exec`.
- Schema definition aligned with [SRS §7](../../../../srs/finance-plugin.md) and [context.md — Accounts](../../context.md#accounts).
- Single-responsibility and DRY per [best-practices.md — Core Principles](../../../../standards/best-practices.md#core-principles).

## Open questions

- None. OQ-04 resolved → configurable `primary_currency` column added; default = first observed CSV currency for that account.
