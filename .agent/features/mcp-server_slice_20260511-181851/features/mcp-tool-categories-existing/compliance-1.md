# Compliance iteration 1 — F07 mcp-tool-categories-existing

## Acceptance criteria

- AC1 (DISTINCT category, lex-sorted, NULL/empty filtered): PASS — `src/mcp/tools/categoriesExisting.ts:25` dedup + sort. Test `tools.categoriesExisting.test.ts:23` ("returns DISTINCT lexicographically; filters NULL/empty").
- AC2 (empty table → `{ categories: [] }` no error): PASS — test `tools.categoriesExisting.test.ts:38`.
- AC3 (auth + logging wrap): PASS — auth via F03, logging via `withMcpLog`. Tests: log events asserted in `:48`.
- AC4 (fresh query reflects mutation): PASS — test `tools.categoriesExisting.test.ts:62` mutates rows array between calls and re-runs.
- AC5 (prepared statement freed in `finally`): PASS — tool delegates to `FinanceDb.all` which already does `try/finally stmt.free()` (lines 53–63 in `src/db/financeDb.ts`).

## Scope coverage

- In scope `Register tool`: PASS — main.ts.
- In scope `Empty input schema`: PASS — no `inputSchema` in config.
- In scope `Query `DISTINCT category``: PASS.
- In scope `Sort lexicographically`: PASS.
- In scope `Filter `Uncategorized` only when DB has NULL/empty`: PASS — actual `Uncategorized` rows are preserved; only NULL/empty are filtered, matching FR-08 wording.
- In scope `Output { categories: string[] }`: PASS.
- In scope `withMcpLog wrap`: PASS.

## Out-of-scope audit

Nothing extra shipped.

## Integration gate (§5.3.1)

`registerCategoriesExistingTool` imported in `src/main.ts`. Tool registration buffered into `JimMcpServer` (from F02). Verdict PASS.

## Stub-body gate (§5.3.2)

No stubs.

## Storybook coverage gate (§5.3.3)

No new UI files. Skipped.

## QA aggregate — PASS.

## Verdict: PASS
