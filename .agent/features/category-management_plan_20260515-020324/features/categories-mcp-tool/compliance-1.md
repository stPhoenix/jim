# Compliance iteration 1 — F02 categories-mcp-tool

## Acceptance criteria

- AC1 — PASS — `src/mcp/tools/categoriesExisting.ts:20-32` reads `source.list()` (catalogue) and sorts lexicographically; old `SELECT DISTINCT transactions.category` removed. Test "AC1 — does not read transactions.category (catalogue source only)".
- AC2 — PASS — fresh `FinanceDb` after `applyMigrations(MIGRATIONS)` returns the seeded catalogue. Test "AC2 — fresh vault (no transactions) returns >= 34 bundled defaults including Uncategorized".
- AC3 — PASS — `registerImportDryRunTool` / `registerImportWriteClassificationsTool` injection shape (`categoriesExisting: async () => string[]`) unchanged; full test suite (605 tests) green including `tests/integration/mcp-import.test.ts`.
- AC4 — PASS — `categoriesExistingConfig().description` exactly matches the new string. Test "AC4 — description string reflects catalogue source".
- AC5 — PASS — Adapter `list()` runs read-only SQL; `db.isDirty()` stays `false`. Test "AC5 — read does not dirty the DB".
- AC6 — PASS — Empty-DB defaults test in place (AC2 test) + adapter mutation test ("reflects mutation between adjacent calls") exercises the post-add path.
- AC7 — N/A — No assertion in `tests/integration/mcp-sdk.test.ts` was on the empty-categories array; integration test green after `CategoriesAdapter` wrapping in `mcp-import.test.ts`.

## Scope coverage

- In scope "Replace SQL with CategoriesAdapter.list()": PASS — `src/mcp/tools/categoriesExisting.ts:20-32`.
- In scope "Keep public MCP shape `{ categories: string[] }` byte-for-byte": PASS — `CategoriesExistingResult` unchanged; handler still emits `structuredContent.categories`.
- In scope "Update call sites in `src/main.ts`": PASS — three places now wrap with `new CategoriesAdapter({ db })`.
- In scope "Update tool description": PASS — `categoriesExistingConfig` returns the new string.
- In scope "Extend tests for empty-DB + transactions case": PASS — `tests/unit/mcp/tools.categoriesExisting.test.ts` rewrite.

## Out-of-scope audit

- Out of scope "UI changes": CLEAN — no `.tsx` files touched.
- Out of scope "unknown-category error code semantics / classify contract": CLEAN — only the data source widened; `importDryRun` / `importClassifications` signatures unchanged.
- Out of scope "new MCP tools for catalogue management": CLEAN — only the existing tool was modified.

## Integration gate

Entry point: `src/main.ts`. Anchors `CategoriesAdapter` appear at line 14 (import), 124 (categories_existing registration), 168 (write_classifications wrapper), 180 (dry_run wrapper), 309 (startup guard). The tool registration `registerCategoriesExistingTool` is reachable from main.ts (already present pre-F02). PASS.

## Stub-body gate

No stubs introduced. PASS.

## QA aggregate

`qa-1.md` verdict: PASS. 605 tests pass; bundle compiles with informational over-budget warning.

## Verdict: PASS
