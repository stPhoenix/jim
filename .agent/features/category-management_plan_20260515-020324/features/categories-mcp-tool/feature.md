# F02 — `categories_existing` MCP tool reads the catalogue

## Purpose

Replace the empty-on-fresh-DB output of the `categories_existing` MCP tool by making it read the catalogue from F01 instead of `SELECT DISTINCT transactions.category`. The MCP agent now always receives a sensible default set, eliminating the hallucinated-categories class of import errors that motivated this plan.

Covers [FR-03](../../context.md#functional-requirements), [FR-12](../../context.md#functional-requirements), [NFR-04](../../context.md#non-functional-requirements).

## Scope

In scope:

- Replace the SQL in [src/mcp/tools/categoriesExisting.ts](../../../../../../src/mcp/tools/categoriesExisting.ts) with a call through `CategoriesAdapter.list()`; drop `category` column projection in favor of `name`.
- Keep the public MCP tool shape (`{ categories: string[] }`) and ordering (lexicographic) byte-for-byte identical.
- Update the call sites in [src/main.ts](../../../../../../src/main.ts) that thread `categoriesExisting` into `registerImportDryRunTool` and `registerImportWriteClassificationsTool` — they call `categoriesExistingExec({ mcpLog, db: async () => db })`, so the new dependency shape must remain a plain `() => Promise<X>`.
- Update the `categories_existing` tool description string to reflect the new source (catalogue, not transactions).
- Update / extend [tests/unit/mcp/tools.categoriesExisting.test.ts](../../../../../../tests/unit/mcp/tools.categoriesExisting.test.ts) to assert the empty-DB case returns the seeded defaults, and that catalogue entries appear even when no transactions exist.

Out of scope:

- Any UI changes (handled by F03).
- Changing the `unknown-category` JSON-RPC error code or the contract of `import_write_classifications` (only the data source widens).
- Adding new MCP tools for catalogue management.

## Acceptance criteria

1. `categoriesExistingExec({ db })` returns the catalogue's `name` column sorted lexicographically; no longer reads `transactions.category`. ([FR-03](../../context.md#functional-requirements))
2. On a fresh vault (no transactions), the tool returns ≥ 34 entries (the bundled defaults), including `Uncategorized`. ([FR-03](../../context.md#functional-requirements))
3. `registerImportDryRunTool` and `registerImportWriteClassificationsTool` continue to compile and pass tests without signature changes; their `categoriesExisting: async () => string[]` injection now ultimately hits the catalogue path. ([FR-12](../../context.md#functional-requirements))
4. The tool description (in `categoriesExistingConfig`) is updated to: "Returns the user-managed category catalogue (lexicographically sorted). Always includes the bundled defaults plus any user-added categories."
5. Reads do not write to the DB; the existing `FinanceDb` instance is non-mutating throughout the call (no `markDirty()` triggered). ([NFR-04](../../context.md#non-functional-requirements))
6. Unit test added: empty-transactions DB still returns the seeded defaults. Existing case (DB with transactions) still passes because the seeder unions in those names at migration time (F01 acceptance #2).
7. No change to the integration test [tests/integration/mcp-sdk.test.ts](../../../../../../tests/integration/mcp-sdk.test.ts) is required; if any assertion depended on the empty array, it must be updated to the defaults set.

## Dependencies

- [F01 — Category catalogue schema & adapter](../category-catalogue-schema/feature.md) — provides `CategoriesAdapter.list()` and the seeded `categories` table.
- Plan context — [../../context.md](../../context.md).
- Existing MCP tool surface — [src/mcp/tools/categoriesExisting.ts](../../../../../../src/mcp/tools/categoriesExisting.ts).
- Call sites — [src/main.ts](../../../../../../src/main.ts) lines registering `registerImportDryRunTool` and `registerImportWriteClassificationsTool`.

## Implementation notes

- [.agent/standards/tech-stack.md — Platform APIs](../../../../standards/tech-stack.md) — MCP server registration patterns unchanged; just swap the data source inside the existing tool module.
- [.agent/standards/code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md) — `src/mcp/tools/` may import from `src/categories/` (adapter); MCP tools sit at the boundary, so importing an adapter is correct.
- [.agent/standards/code-style.md — sql.js / SQLite](../../../../standards/code-style.md) — keep prepared-statement discipline inside the adapter; the MCP tool just `await`s.
- [.agent/standards/best-practices.md — Core Principles](../../../../standards/best-practices.md) — DRY: route through the adapter rather than duplicating SQL across `categoriesExistingExec`, `importDryRun`, `importClassifications`. Framework First: do not re-roll the MCP tool registration helper — keep using `withMcpLog` and `toolMeta`.

## Open questions

- **OQ-F02-1** — Should the tool also surface `is_system` / `usageCount` to MCP clients, or only `name`? Working assumption: name-only — the import-classify protocol only needs name strings; adding fields risks breaking strict clients that key off `structuredContent.categories: string[]`.
- **OQ-F02-2** — Should `import_write_classifications` validate against the *catalogue* (F01) rather than `categories_existing ∪ allowedCategories`? Working assumption: no functional change — the existing validation `universe = existing ∪ allowedCategories` is already correct once `existing` widens to the catalogue.
