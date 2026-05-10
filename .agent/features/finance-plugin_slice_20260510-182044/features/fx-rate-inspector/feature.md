# F29 — FX rate inspector

## Purpose

Read-only UI for inspecting cached FX rates and probing the conversion service. Lets the user verify what rate was used on a specific date and surface gaps in the cache. Resolves [OQ-02](../../context.md#open-questions).

## Scope

In scope:

- Modal opened from settings ("Open FX rate inspector").
- Cached rates browser: filter by base / quote / date range; sortable table.
- Manual-lookup form: inputs `amount`, `from`, `to`, `date`; on submit, calls [F10 convert](../fx-conversion/feature.md) and renders `{ rate, convertedAmount, source ∈ 'cache-hit' | 'fetched' | 'pending' }`.
- "Copy rate" action per row.

Out of scope:

- Editing or deleting cached rates.
- Bulk re-fetch (handled by [F14 fx-backfill](../fx-backfill/feature.md)).

## Acceptance criteria

1. Opening the inspector shows the cached rates table with default sort by `(date desc, base, quote)`.
2. Filter `base = 'USD'` narrows the table to USD-base rows.
3. Manual lookup `convert(100, USD, EUR, 2026-05-08)` with cache populated returns `source: 'cache-hit'` and the converted amount.
4. Manual lookup with cache empty and provider available returns `source: 'fetched'` and the cache is updated as a side effect of the conversion call (this matches existing F10 behaviour — the inspector does not mutate cache itself).
5. Manual lookup with cache empty and provider unreachable returns `source: 'pending'` and surfaces a hint without throwing.
6. Modal cleans up React root on close.

## Dependencies

- [F09 — fx-cache](../fx-cache/feature.md)
- [F10 — fx-conversion](../fx-conversion/feature.md)

## Implementation notes

- Modal lifecycle per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).
- Read-only adapter access per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite) (use `db.all` through `FinanceDb`; no direct `db.exec`).
- Form validation via Zod per [code-style.md — Zod](../../../../standards/code-style.md#zod).

## Open questions

- None.
