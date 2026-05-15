# Impl iteration 1 — F01 category-catalogue-schema

## Summary

Added `src/categories/` module with migration v5 (creates `categories` table + `categories_is_system_idx` index, seeds defaults ∪ in-use names, flags `Uncategorized` as system), typed errors, seed helper, and `CategoriesAdapter` (list/add/rename/remove cascade + usageCount + ensureUncategorized). Migration registered in `src/db/migrations.ts`. Plugin onload runs a startup guard (`runCategoryStartupGuard`) that re-inserts `Uncategorized` if missing.

## Files touched

- `src/categories/types.ts` — `CategoryRow`, `ListedCategory`, `RemoveOptions`.
- `src/categories/errors.ts` — `DuplicateCategoryError`, `SystemCategoryError`, `CategoryInUseError`, `InvalidCategoryNameError`, `CategoryNotFoundError`.
- `src/categories/seed.ts` — `DEFAULT_CATEGORY_NAMES`, `UNCATEGORIZED`, `seedCategories(db)`, `ensureUncategorizedPresent(db)` (raw-db helper, kept for completeness; adapter method is the runtime guard).
- `src/categories/migration.ts` — `CATEGORIES_MIGRATION` v5 with seed inside migration up().
- `src/categories/categoriesAdapter.ts` — `CategoriesAdapter` with `list`, `get`, `add`, `rename`, `remove`, `usageCount`, `ensureUncategorized`.
- `src/categories/index.ts` — barrel.
- `src/db/migrations.ts` — imports and appends `CATEGORIES_MIGRATION`.
- `src/main.ts` — imports `CategoriesAdapter`, adds `runCategoryStartupGuard` called at end of `onload`.

## Tests added or updated

- `tests/unit/categories/categoriesAdapter.test.ts` — covers all AC: AC1 table+index shape, AC2 default seed + union with txn categories + system flag, AC3 migration idempotence, AC4 sort + usageCount + soft-delete exclusion, AC5 add trim/empty/too-long/duplicate, AC6 rename cascade (N=3) + system + duplicate + not-found, AC7 remove with/without reassign + system, AC8 log events for add/rename/remove, FR-13 ensureUncategorized re-insert + flag repair.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- Added `CategoryNotFoundError` (not in spec but required for rename/remove on a name that does not exist; without it the only signal would be a no-op SQL update).
- `usageCount(name)` is exposed publicly so F03 can use it directly without re-listing.
- Re-seed guard implemented as `CategoriesAdapter.ensureUncategorized()` (idiomatic adapter API) rather than a free function on raw `SqlJsDatabase`. The raw-db helper `ensureUncategorizedPresent` is also exported for the migration-time seeder convenience but not used at runtime.

## Assumptions

- Per OQ-F01-2: migration-time seed only; future defaults ship via a future migration `version: 6+`. The startup guard only re-inserts `Uncategorized`, never re-seeds the full default list.
- Per OQ-F01-3: no foreign-key constraint on `transactions.category → categories.name` (avoids long lock cascades).

## Open questions

- None blocking F02/F03. AC8 log redaction policy: log payload contains category names; logger default `info` level redaction is unchanged — names are not on the `ALWAYS_REDACT_KEYS` list, so they appear in `info` logs. NFR-05 says "no category names at level `info`+ if user opts into PII redaction" — opt-in not implemented; current behaviour matches existing patterns (e.g. accounts log `name`).
