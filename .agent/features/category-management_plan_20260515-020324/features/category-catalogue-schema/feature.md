# F01 — Category catalogue schema & adapter

## Purpose

Introduce a first-class catalogue of selectable category names that is independent of the `transactions.category` column, seed it from the existing default JSON plus any in-use names, and ship a typed adapter that owns CRUD with cascading rename + reassign-on-remove. This is the foundation: it does not change UX yet, but every other slice (MCP source-of-truth swap, management widget) reads through this adapter.

Covers [FR-01](../../context.md#functional-requirements), [FR-02](../../context.md#functional-requirements), [FR-04](../../context.md#functional-requirements), [FR-05](../../context.md#functional-requirements), [FR-06](../../context.md#functional-requirements), [FR-07](../../context.md#functional-requirements), [FR-13](../../context.md#functional-requirements), [NFR-02](../../context.md#non-functional-requirements), [NFR-03](../../context.md#non-functional-requirements), [NFR-05](../../context.md#non-functional-requirements).

## Scope

In scope:

- New `categories` SQL table behind a `version: 5` migration.
- A `CategoriesAdapter` with `list()`, `add(name)`, `rename(oldName, newName)`, `remove(name, { reassignToUncategorized })`, `usageCount(name)`.
- Seed routine that runs once at migration time: insert defaults from `src/mcp/prompts/categories.default.json` ∪ distinct non-empty `transactions.category` values; mark `Uncategorized` as `is_system=1`.
- Re-seed guard on every plugin start: if `Uncategorized` is missing, insert it (FR-13).
- Unit tests covering migration idempotence, seed union behaviour, cascading rename, remove with and without reassign, system-row protection.
- Structured logger events (`categories.add`, `categories.rename`, `categories.remove`).

Out of scope:

- MCP tool wiring (handled by F02).
- Any React UI (handled by F03).
- Importing categories from external sources beyond the bundled JSON.
- Category icons, colours, ordering, or hierarchy.

## Acceptance criteria

1. Running migrations on a vault at `user_version < 5` creates the `categories` table with columns `name TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, is_system INTEGER NOT NULL DEFAULT 0`, plus index `categories_is_system_idx`. ([FR-01](../../context.md#functional-requirements))
2. Seeding inserts every entry from `categories.default.json` exactly once, plus every distinct non-empty `transactions.category` not already present. `Uncategorized` is the only row with `is_system=1`. ([FR-02](../../context.md#functional-requirements), [FR-13](../../context.md#functional-requirements))
3. Re-running migrations on a vault at `user_version = 5` is a no-op (no duplicate rows, no schema error). ([NFR-02](../../context.md#non-functional-requirements))
4. `CategoriesAdapter.list()` returns rows sorted lexicographically by `name`, each row tagged with `is_system: boolean` and `usageCount: number` (joined against non-soft-deleted transactions).
5. `add(name)` trims whitespace, rejects empty / longer-than-60-chars input, and throws `DuplicateCategoryError` on case-sensitive collision. ([FR-04](../../context.md#functional-requirements))
6. `rename(oldName, newName)` runs inside a single `BEGIN`/`COMMIT`: updates the catalogue row and `transactions.category` in lockstep; throws `SystemCategoryError` when `oldName` is a system row; throws `DuplicateCategoryError` when `newName` already exists. ([FR-05](../../context.md#functional-requirements), [FR-07](../../context.md#functional-requirements), [NFR-03](../../context.md#non-functional-requirements))
7. `remove(name, { reassignToUncategorized: true })` reassigns every referencing transaction to `Uncategorized` and then deletes the row inside one `BEGIN`/`COMMIT`. `remove(name, { reassignToUncategorized: false })` rejects with `CategoryInUseError` when usage count > 0. Both variants throw `SystemCategoryError` on system rows. ([FR-06](../../context.md#functional-requirements), [FR-07](../../context.md#functional-requirements), [NFR-03](../../context.md#non-functional-requirements))
8. Every successful mutation emits a structured log event via the existing `Logger`: `categories.add { name }`, `categories.rename { from, to, txnsAffected }`, `categories.remove { name, reassigned }`. ([NFR-05](../../context.md#non-functional-requirements))
9. Vitest unit tests under `tests/unit/categories/` cover: migration seed with empty DB, migration seed with pre-existing transaction categories, idempotent re-migration, rename cascade with N=3 transactions, remove with reassign, remove with reject, system-row protection, duplicate detection.

## Dependencies

- Plan context — [../../context.md](../../context.md) (FR/NFR ids).
- No predecessor feature.
- Reuses the bundled default list from [src/mcp/prompts/categories.default.json](../../../../../../src/mcp/prompts/categories.default.json), already imported by [src/mcp/prompts/importCsv.ts](../../../../../../src/mcp/prompts/importCsv.ts) — the same JSON must be the canonical source for the seeder.

## Implementation notes

- [.agent/standards/tech-stack.md — Data Layer](../../../../standards/tech-stack.md) — wire the new table through `sql.js` and the existing migration runner; do not bypass `FinanceDb`.
- [.agent/standards/code-style.md — sql.js / SQLite](../../../../standards/code-style.md) — register the migration via the ordered `MIGRATIONS` array, prepared statements only, bind parameters, free in `finally`, transactions for cascades.
- [.agent/standards/code-style.md — Error Handling](../../../../standards/code-style.md) — throw typed errors at the boundary; adapter returns plain results or throws — no `Result<T, E>` here since callers are internal.
- [.agent/standards/code-style.md — Logging](../../../../standards/code-style.md) — `logger.info('categories.rename', { from, to, txnsAffected })` style; never PII above debug.
- [.agent/standards/code-style.md — Testing (Vitest + msw)](../../../../standards/code-style.md) — in-memory sql.js DB per test; no shared state.
- [.agent/standards/best-practices.md — Core Principles](../../../../standards/best-practices.md) — Framework First: reuse `FinanceDb.transaction` and the existing `MIGRATIONS` ordering; do not invent a new migration runner.
- [.agent/standards/project-structure.md — `src/`](../../../../standards/project-structure.md) — new code lives under `src/categories/` (`categoriesAdapter.ts`, `migration.ts`, `types.ts`, `seed.ts`, `errors.ts`); mirror the layout of `src/accounts/`.

## Open questions

- **OQ-F01-1** — Should `Uncategorized`'s `is_system` flag prevent it from being deleted *and* skip the usage check when reassigning? Working assumption: yes — `Uncategorized` is always present and is always a valid reassignment target even when its usage count is high.
- **OQ-F01-2** — Should the seed routine run idempotently on every plugin load (in case the JSON file gains entries in a later release), or only at migration time? Working assumption: migration-time only for the user's existing rows; ship newly-added defaults via a future migration `version: 6+`, not by re-running seed on load. Confirm with user before implementing.
- **OQ-F01-3** — Are there any vault-wide foreign keys we need to add on `transactions.category` referencing `categories.name`? Working assumption: no — keep the columns decoupled to avoid a destructive `UPDATE` lock cascade during long imports.
