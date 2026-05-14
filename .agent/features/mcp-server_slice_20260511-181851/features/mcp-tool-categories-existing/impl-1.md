# Impl iteration 1 — F07 mcp-tool-categories-existing

## Summary

`src/mcp/tools/categoriesExisting.ts` ships `categories_existing` — runs `SELECT DISTINCT category FROM transactions ORDER BY category` through the existing `FinanceDb.all` prepared-statement helper (statements freed via `FinanceDb`'s own `finally`), filters `null` + empty-string rows, sorts lexicographically (UTF-8 codepoint), and returns `{ categories: string[] }`. Registered in `main.ts` alongside `vault_info` with `_meta: toolMeta({ since: '1.0' })` and the `withMcpLog` bracket.

## Files touched

- `src/mcp/tools/categoriesExisting.ts` — new tool.
- `src/main.ts` — `registerCategoriesExistingTool` wired.

## Tests added or updated

- `tests/unit/mcp/tools.categoriesExisting.test.ts` (5): dedupe + lex sort + NULL/empty filter, empty-table → `[]`, log events, name constant, fresh-query reflects DB mutation between calls.

## Deviations

None.

## Assumptions

- Soft-deleted rows' categories are included (OQ-07 default).
- `FinanceDb.all` prepared-statement freeing is in the wrapper; the tool doesn't open its own statements.

## Open questions

OQ-07 stays open; revisit when classification picklist surfaces categories that have no live rows.
