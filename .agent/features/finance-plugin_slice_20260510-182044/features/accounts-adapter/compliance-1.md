# Compliance iteration 1 — F06 accounts-adapter

## Acceptance criteria

- AC1 (create returns stable id; subsequent reads return the account): PASS — `tests/unit/accounts/accountsAdapter.test.ts:67`.
- AC2 (rename updates name + bumps updated_at + leaves linked txns unchanged): PASS — `tests/unit/accounts/accountsAdapter.test.ts:80`. Linked-txns invariant trivially satisfied — no FK edit, txns table not yet created (F12).
- AC3 (duplicate names allowed; distinct ids): PASS — `tests/unit/accounts/accountsAdapter.test.ts:93`.
- AC4 (archive/unarchive + `includeArchived` filter): PASS — `tests/unit/accounts/accountsAdapter.test.ts:103`.
- AC5 (prepared statements; raw SQL never receives user values): PASS — `src/accounts/accountsAdapter.ts:28–80` (every mutation uses `db.run(sql, params)` which routes through `db.prepare` per `src/db/financeDb.ts:42`); `tests/unit/accounts/accountsAdapter.test.ts:131` exercises a SQL-injection name string.
- AC6 (Vitest in-memory tests cover create / rename / archive / unarchive paths): PASS — 7 tests against an in-memory `SQL.Database()`.

## Scope coverage

- In scope "Schema migration adding `accounts(...)` and indexes; primary_currency ISO 4217 NOT NULL": PASS — `src/accounts/migration.ts`.
- In scope "`createAccount(...)` returning generated id; default `primary_currency` resolved at call site": PASS — `src/accounts/accountsAdapter.ts:27`.
- In scope "rename/setColor/setPrimaryCurrency/archive/unarchive/list": PASS — adapter methods.
- In scope "All mutations bump `updated_at` and mark `FinanceDb.dirty`": PASS — every UPDATE writes `updated_at`; every `db.run` calls `markDirty()` per `src/db/financeDb.ts:111`.

## Out-of-scope audit

- Out of scope "Account UI (F27)": CLEAN.
- Out of scope "Auto-discovery from CSV (F13)": CLEAN — no CSV import here.
- Out of scope "Opening balance ledger (F07)": CLEAN.
- Out of scope "Aggregation / balance computation (F15)": CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` reaches `src/accounts/migration.ts` via `loadFinanceDb` → `applyMigrations(db, MIGRATIONS, …)` → `MIGRATIONS = [ACCOUNTS_MIGRATION]`. `AccountsAdapter` is consumed by tests today; first runtime caller arrives in F13/F27. No wiring regex bullet ("wire/mount/register/onload/UI") for the adapter itself in F06's scope (it's an adapter library), so §5.3.1 emits a warning only.

## Stub-body gate

No stubs. Gate PASS silently.

## Integration notes

- `AccountsAdapter` not yet instantiated by main.ts (no UI driver yet); first runtime caller will be F13's CSV-import auto-discovery.

## Verdict: PASS
