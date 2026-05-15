# Compliance iteration 1 — F01 category-catalogue-schema

## Acceptance criteria

- AC1 — PASS — `src/categories/migration.ts:1-19` creates table with `name TEXT PRIMARY KEY, created_at, updated_at, is_system INTEGER NOT NULL DEFAULT 0`, plus `categories_is_system_idx`. Test `tests/unit/categories/categoriesAdapter.test.ts` "AC1 — migration creates categories table" asserts column shape + index.
- AC2 — PASS — `src/categories/seed.ts:13-37` seeds defaults ∪ in-use values; `Uncategorized` flagged `is_system=1` via `ensureUncategorizedFlag`. Tests: "AC2 — seed inserts all defaults + Uncategorized flagged" and "AC2 — seed unions distinct non-empty existing transactions.category".
- AC3 — PASS — `applyMigrations()` skips when current ≥ pending; test "AC3 — re-running migrations on user_version=5 is a no-op" exercises idempotence.
- AC4 — PASS — `src/categories/categoriesAdapter.ts:32-52` `list()` runs `ORDER BY c.name` with joined usage subquery filtering `deleted_at IS NULL`. Tests "AC4 — list returns sorted rows" + "AC4 — soft-deleted transactions excluded".
- AC5 — PASS — `validateName()` and `exists()` in `categoriesAdapter.ts:163-168, 152-155`. Tests cover trim/empty/too-long/duplicate-case-sensitive (4 cases).
- AC6 — PASS — `rename()` uses `db.transaction(...)`, throws `SystemCategoryError`/`DuplicateCategoryError`. Tests: cascade with N=3, system rejection, duplicate rejection, not-found.
- AC7 — PASS — `remove()` runs reassign+delete inside `db.transaction(...)`, throws `CategoryInUseError` when usage>0 and not reassigning, `SystemCategoryError` on system rows. Tests cover both variants + system row.
- AC8 — PASS — `logger.info('categories.add' | 'categories.rename' | 'categories.remove', { ... })` fires after each mutation. Three AC8 tests assert the log lines contain the event name and the relevant payload tokens.
- AC9 — PASS — `tests/unit/categories/categoriesAdapter.test.ts` covers all listed cases: migration seed with empty DB, migration seed with pre-existing categories, idempotent re-migration, rename cascade with N=3, remove with/without reassign, system protection, duplicate detection.

## Scope coverage

- In scope "New `categories` SQL table behind a `version: 5` migration": PASS — `src/categories/migration.ts:3` `version: 5`.
- In scope "`CategoriesAdapter` with `list/add/rename/remove/usageCount`": PASS — `src/categories/categoriesAdapter.ts:20-159` (all methods plus `ensureUncategorized` and `get`).
- In scope "Seed routine ... defaults ∪ in-use values; mark Uncategorized is_system=1": PASS — `src/categories/seed.ts:13-37`.
- In scope "Re-seed guard on every plugin start": PASS — `src/main.ts:runCategoryStartupGuard` invoked at end of `onload`; calls `adapter.ensureUncategorized()` which re-inserts when missing and repairs the `is_system` flag.
- In scope "Unit tests covering migration idempotence, seed union, cascade rename, remove variants, system protection, duplicate detection": PASS — `tests/unit/categories/categoriesAdapter.test.ts` (24 tests).
- In scope "Structured logger events": PASS — three log events emitted on successful mutations.

## Out-of-scope audit

- Out of scope "MCP tool wiring": CLEAN — no edits to `src/mcp/tools/categoriesExisting.ts`.
- Out of scope "React UI": CLEAN — no `.tsx` files created.
- Out of scope "External category imports": CLEAN — only defaults from bundled JSON.
- Out of scope "icons/colours/ordering/hierarchy": CLEAN — none added.

## Integration gate

Entry point scanned: `src/main.ts`. Anchor `CategoriesAdapter` appears at `src/main.ts:14` (import) and `src/main.ts:309` (instantiation in `runCategoryStartupGuard`). Migration registered via `src/db/migrations.ts:7` (`CATEGORIES_MIGRATION`), loaded by `loadFinanceDb` which is reached from `src/main.ts:548`. PASS.

## Stub-body gate

No stub markers detected in `src/categories/**` or in the `runCategoryStartupGuard` body. PASS.

## QA aggregate

`qa-1.md` verdict: PASS. All four gates (typecheck, lint, tests, build) PASS; 601 tests green; build exits 0 with informational over-budget warning (18.7 KB).

## Verdict: PASS
