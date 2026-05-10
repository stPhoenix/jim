# Compliance iteration 1 — F03 persistence

## Acceptance criteria

- AC1 (first `getFinanceDb()` triggers WASM load; subsequent calls reuse singleton): PASS — `src/main.ts:64` short-circuits on `this.financeDbPromise`; `src/db/loadFinanceDb.ts:31` caches `sqlJsPromise`. Re-load behaviour exercised in `tests/unit/db/loadFinanceDb.test.ts:50` (round-trip via close + reopen).
- AC2 (no existing blob → blob created after first mutation + debounce): PASS — `src/db/financeDb.ts:120` `doFlush` creates dir then `writeBinary`. Covered by `tests/unit/db/financeDb.test.ts:138` (creates `.jim/finance` dir + writes blob) and `tests/unit/db/loadFinanceDb.test.ts:48` (round-trip).
- AC3 (each subsequent reload reads blob + applies pending migrations + bumps `user_version`): PASS — `src/db/loadFinanceDb.ts:39` reads existing blob; `src/db/migrations.ts:21` reads + bumps `PRAGMA user_version`. Covered by `tests/unit/db/loadFinanceDb.test.ts:50` (re-open applies only the new migration; prior rows preserved) and `tests/unit/db/migrations.test.ts:37` (ordered + version bump).
- AC4 (mutations within 2s coalesced into one `writeBinary`): PASS — `src/db/financeDb.ts:31` debounce-wraps `flush()`; `tests/unit/db/financeDb.test.ts:74` asserts 3 mutations + 2000ms tick = exactly one `writeBinary`.
- AC5 (closing FinanceView while dirty flushes synchronously): PASS — `src/ui/FinanceView.ts:55` awaits `dbInstance.flush()` in `onClose` if `isDirty()`. Behaviour exercised in `tests/unit/db/financeDb.test.ts:111` (close after mutation triggers `writeBinary`).
- AC6 (plugin disable while dirty flushes before tearing down): PASS — `src/main.ts:50` awaits `db.close()` in `onunload`, which flushes via `src/db/financeDb.ts:97`. Same behaviour as AC5 (`close()` calls `flush()` before `db.close()`).
- AC7 (Vitest in-memory DB suite asserts migration runner is idempotent): PASS — `tests/unit/db/migrations.test.ts:53` (`is idempotent — second run applies nothing`) plus the 4 sibling tests cover ordered application, rollback, and duplicate detection. Suite runs against an in-memory `SQL.Database()`.

## Scope coverage

- In scope "Lazy `await import('sql.js')` on first FinanceView open; module cached across opens": PASS — `src/db/loadFinanceDb.ts:32` dynamic `import('sql.js')` inside cached promise.
- In scope "Initialise `Database` from `<vault>/.jim/finance/db.sqlite` if present; fresh DB otherwise": PASS — `src/db/loadFinanceDb.ts:39`.
- In scope "Migrations module: ordered array, applied in single transaction reading `PRAGMA user_version`": PASS — `src/db/migrations.ts:14`.
- In scope "`db.prepare(...)` everywhere; statements freed in `finally`": PASS — `src/db/financeDb.ts:42, 56, 70`.
- In scope "In-memory `dirty` flag set on every mutation; debounced (2s) flush via shared `debounce` util": PASS — `src/db/financeDb.ts:108–113`; `src/util/debounce.ts`.
- In scope "Forced flush on `view.onClose` and `plugin.onunload`": PASS — `src/ui/FinanceView.ts:55`; `src/main.ts:50`.
- In scope "`serialize()` → `Uint8Array` → `vault.adapter.writeBinary(...)`": PASS — `src/db/financeDb.ts:117–125`.
- In scope "Typed wrappers `db.all`, `db.get`, `db.run` exposed only inside the module": PASS — `src/db/financeDb.ts:38–80`. `db.exec` exposed for migrations only (see deviation in impl-1.md).

## Out-of-scope audit

- Out of scope "Specific table schemas (delivered by F06, F07, F09, F12)": CLEAN — `MIGRATIONS = []`; no `CREATE TABLE` outside test fixtures.
- Out of scope "Backup / export tooling": CLEAN — no export beyond `Database.export()` used internally.
- Out of scope "Concurrent writer detection": CLEAN — single chain serialises within one process; no cross-process locking.

## QA aggregate

`## Verdict: PASS` — typecheck, lint, build, 41 tests all green.

## Integration gate

Entry point `src/main.ts` imports `@/db` (anchors `loadFinanceDb`, `FinanceDb`), passes `getFinanceDb` to `FinanceView`. `FinanceView.onOpen` resolves the DB. `src/util/debounce.ts` reached via `src/db/financeDb.ts`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stub markers. Wiring bullets (`getFinanceDb`, view-side resolution, `onunload` flush) all functional. Gate PASS silently.

## Verdict: PASS
