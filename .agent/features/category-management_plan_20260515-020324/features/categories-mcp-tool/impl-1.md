# Impl iteration 1 — F02 categories-mcp-tool

## Summary

`categoriesExistingExec` now reads from a `CategoriesQueryDb` whose new shape is `{ list(): ReadonlyArray<{ name: string }> }` — satisfied by `CategoriesAdapter` from F01. The empty-on-fresh-DB hole is closed: the seeded catalogue always returns ≥ 34 entries. Tool description updated. Downstream `import_write_classifications` / `import_dry_run` callers continue to use the same `categoriesExisting: async () => string[]` injection; their wrappers in `src/main.ts` now build a `CategoriesAdapter` and pass it through. Integration test updated to construct the adapter instead of passing the raw `FinanceDb`.

## Files touched

- `src/mcp/tools/categoriesExisting.ts` — replaced raw SQL with adapter call; redefined `CategoriesQueryDb`; updated `description`.
- `src/main.ts` — `registerCategoriesExistingTool` and the two `categoriesExisting` async functions wrap `CategoriesAdapter` around `getFinanceDb()`.
- `tests/unit/mcp/tools.categoriesExisting.test.ts` — replaced legacy mock with adapter-shape mock; added AC2 fresh-vault test, AC4 description test, AC5 read-does-not-dirty test; rewrote mutation test using real adapter.
- `tests/integration/mcp-import.test.ts` — wraps the `FinanceDb` instances with `new CategoriesAdapter({ db })` in two `categoriesExistingExec` call sites.

## Tests added or updated

- `tests/unit/mcp/tools.categoriesExisting.test.ts` — full rewrite of dep shape; new tests for AC1/AC2/AC4/AC5 + existing handler/log assertions retained.
- `tests/integration/mcp-import.test.ts` — adapter wiring; assertions otherwise unchanged.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

None.

## Assumptions

- Per OQ-F02-1: name-only output preserved (no `is_system` / `usageCount` on the wire). `structuredContent.categories: string[]` byte-for-byte identical contract.
- Per OQ-F02-2: validation universe in `importDryRun` / `importClassifications` is `categoriesExisting ∪ allowedCategories` — still correct, just `existing` is now wider.

## Open questions

None.
