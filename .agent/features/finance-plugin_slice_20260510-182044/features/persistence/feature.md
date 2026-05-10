# F03 — Persistence layer (sql.js)

## Purpose

Wrap sql.js into a single `FinanceDb` adapter that owns the lazy WASM load, the on-disk blob, the migration sequence, and the debounced save. Every later feature that touches storage goes through this adapter. Covers [NFR-05 / NFR-06 / NFR-07 / NFR-08](../../context.md#non-functional-requirements).

## Scope

In scope:

- Lazy `await import('sql.js')` on first `FinanceView` open; module cached across opens.
- Initialise `Database` from `<vault>/.jim/finance/db.sqlite` if present; fresh DB otherwise.
- Migrations module: ordered array `{ version, up(db) }`, applied in a single transaction reading `PRAGMA user_version`.
- `db.prepare(...)` everywhere; statements freed in `finally`.
- In-memory `dirty` flag set on every mutation; debounced (2 s) flush via shared `debounce` util.
- Forced flush on `view.onClose` and `plugin.onunload`.
- `serialize()` → `Uint8Array` → `vault.adapter.writeBinary(...)` write path.
- Typed wrappers `db.all`, `db.get`, `db.run` exposed only inside the module; no external `db.exec` callers.

Out of scope:

- Specific table schemas (delivered by F06, F07, F09, F12).
- Backup / export tooling.
- Concurrent writer detection (single-user constraint per [context.md — Constraints](../../context.md#constraints)).

## Acceptance criteria

1. First call to `getFinanceDb()` triggers WASM download/load; subsequent calls reuse the singleton.
2. Opening a vault with no existing blob creates `<vault>/.jim/finance/db.sqlite` after first mutation + debounce.
3. Each subsequent plugin reload reads the blob and applies any pending migrations in order, bumping `PRAGMA user_version`.
4. Mutations within a 2-second window are coalesced into one `writeBinary`.
5. Closing the `FinanceView` while `dirty=true` flushes synchronously.
6. Plugin disable while `dirty=true` flushes before tearing down.
7. Vitest in-memory DB suite asserts the migration runner applies migrations idempotently.

## Dependencies

- [F01 — plugin-foundation](../plugin-foundation/feature.md) (lifecycle hooks).
- [F02 — logging](../logging/feature.md) (errors and timings).

## Implementation notes

- sql.js patterns per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite).
- Storage path and lazy-load contract per [tech-stack.md — Data Layer](../../../../standards/tech-stack.md#data-layer) and [tech-stack.md — Storage Layout](../../../../standards/tech-stack.md#storage-layout).
- Debounce sharing rule per [code-style.md — Async & Concurrency](../../../../standards/code-style.md#async--concurrency).
- Test approach for in-memory DB per [tech-stack.md — Testing](../../../../standards/tech-stack.md#testing) and [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).
- Single-responsibility per [best-practices.md — Core Principles](../../../../standards/best-practices.md#core-principles).

## Open questions

- None feature-specific.
