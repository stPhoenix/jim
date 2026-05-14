# F07 — Tool `categories_existing`

## Purpose

Surface `DISTINCT category` from the live `transactions` table so the agent can union it with the skill's `allowedCategories` picklist when classifying. Read-only, no FX, no workdir. Covers [`context.md#fr-08`](../../context.md).

## Scope

In scope

- Register tool `categories_existing`, empty input.
- Query `FinanceDb` for `SELECT DISTINCT category FROM transactions WHERE category IS NOT NULL AND category <> ''`.
- Sort lexicographically ascending (UTF-8 codepoint order, no locale).
- Apply F11's category-validation contract: filter out `Uncategorized` only if it is empty-string-equivalent in DB (treat NULL + `''` as the same bucket; `Uncategorized` itself is preserved as a value).
- Output `{ categories: string[] }`.
- Wrap in `withMcpLog`.

Out of scope

- Caching (the table is small; query each call).
- Soft-delete handling (see OQ-07 — default: include soft-deleted rows' categories until SRS clarifies).

## Acceptance criteria

1. Returns `DISTINCT category` from `transactions`, lexicographically sorted, `Uncategorized` filtered only when DB has `NULL` / `''` rows (FR-08).
2. Empty table → returns `{ categories: [] }`, no error.
3. Auth + logging wrap as for every tool.
4. Result is a fresh query — two adjacent calls on a mutated DB reflect both states correctly.
5. Uses a prepared statement freed in `finally` per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) sql.js section.

## Dependencies

- F03, F04 — auth + logging.
- Existing `FinanceDb` adapter (see [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) `src/db/`).

## Implementation notes

- Tool lives at `src/mcp/tools/categoriesExisting.ts` per project structure.
- All DB access through the `FinanceDb` wrapper, no raw `db.exec` per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) sql.js section.
- Free statement in `finally` (same standards section).

## Open questions

- **OQ-07** Treatment of soft-deleted rows. Default: include their categories; SRS is silent. Revisit if classification picklist starts surfacing categories that no longer have live rows.
