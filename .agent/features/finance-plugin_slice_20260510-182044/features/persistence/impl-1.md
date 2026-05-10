# Impl iteration 1 — F03 persistence

## Summary

Built the `FinanceDb` adapter on top of sql.js: ordered migration runner with `PRAGMA user_version`, prepared-statement-only typed wrappers (`run`/`exec`/`all`/`get`/`transaction`), in-memory `dirty` flag, 2-second debounced flush, forced flush on view close + plugin unload. `loadFinanceDb()` lazy-imports `sql.js` on first call and caches the WASM-loaded singleton across opens. Configured esbuild to copy `sql-wasm.wasm` next to `main.js` on prod build, and wired `JimPlugin.getFinanceDb()` to pass `locateFile` so the runtime can find the WASM via the plugin's resource path.

## Files touched

- `src/util/debounce.ts` — shared `debounce(fn, waitMs)` with `flush()` / `cancel()` helpers (single source per code-style).
- `src/db/types.ts` — `Migration`, `BinaryFileAdapter`, `SqlJsDatabase`, `SqlValue`, `SqlParams` (re-exporting `sql.js` types).
- `src/db/migrations.ts` — `applyMigrations(db, migrations, logger?)` reads `PRAGMA user_version`, sorts pending, runs all in one `BEGIN…COMMIT`, bumps version, rolls back on error; `readUserVersion` helper; rejects duplicate versions.
- `src/db/financeDb.ts` — `FinanceDb` class. Statements always go through `prepare → finally free`. Mutations call `markDirty()` which (re-)schedules the debounced flush. `flush()` chains writes serially via a promise chain; copies `Database.export()` into a fresh `ArrayBuffer` to satisfy Obsidian's `writeBinary` signature.
- `src/db/loadFinanceDb.ts` — singleton lazy `await import('sql.js')` (cached `Promise<SqlJsStatic>`); reads existing blob from adapter or starts fresh; runs migrations; constructs `FinanceDb`. `resetSqlJsCacheForTests()` exposed for clean test isolation.
- `src/db/index.ts` — boundary re-exports.
- `src/main.ts` — `getFinanceDb()` lazy-creates the singleton; `onunload` awaits + closes; passes `sqlJsConfig.locateFile` mapping `sql-wasm.wasm` to the plugin's vault resource path so Obsidian's renderer can load it.
- `src/ui/FinanceView.ts` — accepts a `FinanceDbProvider` callback; resolves the DB after `onOpen` mounts the React root; flushes on `onClose` if `isDirty()`.
- `esbuild.config.mjs` — prod build copies `sql.js/dist/sql-wasm.wasm` → project root; size log line now includes the WASM sidecar.
- `.gitignore` — adds `sql-wasm.wasm` and `styles.css` (build outputs).
- `package.json` — adds `sql.js`, `@types/sql.js` deps.

## Tests added or updated

- `tests/unit/util/debounce.test.ts` — coalesce within window; `flush()`; `cancel()` (uses `vi.useFakeTimers`).
- `tests/unit/db/migrations.test.ts` — empty list returns 0; ordered application + version bump; idempotent second run; rollback + version unchanged on error; duplicate version rejected.
- `tests/unit/db/financeDb.test.ts` — `run()` mark-dirty + statement free; AC4 coalesce 3 mutations within 2s into a single `writeBinary`; explicit `flush()`; no-op `flush()` when clean; AC5 close-flushes (also covers AC6 via the same path); transaction commit + rollback semantics; `get()` null + value; ensures parent dir is created before write (covers AC2 fresh-vault path).
- `tests/unit/db/loadFinanceDb.test.ts` — fresh DB → migrate → flush → reopened blob has data (AC1 + AC2); reopen with newer migrations applies only the pending ones, preserving prior rows (AC3 + AC7 idempotency).

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- **`BinaryFileAdapter` interface, not raw Obsidian `DataAdapter`** — keeps `FinanceDb` testable in Node without Obsidian. Same pattern as `FileAdapterLike` in F02. Obsidian's adapter is structurally compatible with the subset used.
- **`sql.js` + WASM bundling**: F03 scope says "Lazy `await import('sql.js')`" — done. Tech-stack notes the WASM is "loaded on demand on first FinanceView open via dynamic `import()` and a fetched `.wasm` artifact bundled alongside `main.js`". The bundling part needed a build step: `esbuild.config.mjs` now copies `sql-wasm.wasm` to project root on prod build. Runtime location resolves via `sqlJsConfig.locateFile` in `JimPlugin.getFinanceDb()`. WASM sits beside `main.js` and is **not** counted toward the 1 MB JS budget per tech-stack.
- **Direct `db.exec()` is exposed** on `FinanceDb` for migration-internal needs (e.g. `BEGIN`/`COMMIT`). Per scope "no external `db.exec` callers" — `db.exec` is only used by the adapter itself and the migration `up(db)` callbacks. External consumers (other features) should use `run`/`all`/`get`/`transaction`.

## Assumptions

- Obsidian's `vault.adapter` provides `getResourcePath(plugin-relative-path)` returning a URL Electron's renderer can fetch (true per Obsidian docs).
- `manifest.dir` is set on plugin instances installed in the standard `.obsidian/plugins/<id>` location. Falls back to that path if absent.
- Test runs use `sql.js`'s Node entry (resolves WASM via the package's `dist/` directory). Verified by all DB tests passing with no extra config.

## Open questions

None.
