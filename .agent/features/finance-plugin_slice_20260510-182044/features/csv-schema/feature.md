# F04 — CSV schema + Zod row validation

## Purpose

Define the canonical CSV row shape as a single Zod schema and a per-row error reporter. Decouples validation from any UI or DB. Covers [FR-03 (papaparse + Zod)](../../context.md#import) and [FR-04 (reject all on failure with row-level errors)](../../context.md#import). Pure logic — qualifies for ≥ 80 % coverage under [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- `csvRowSchema` (Zod): `date`, `amount`, `currency`, `category`, `description`, `account`, `transaction_id?`, `transfer_id?` (8 fields, exact order, exact case).
- Per-field constraints: ISO `yyyy-mm-dd` not in future; signed decimal up to 2 fractional digits, no thousands separator, non-zero; ISO 4217 3-letter uppercase; non-empty trimmed strings; optional fields `z.string().trim().default('')`.
- `validateCsvRows(rows: unknown[])` → `Result<NormalizedRow[], CsvErrorReport>` where `CsvErrorReport` lists `{ row, field, reason }`.
- Sample CSV asset bundled with the plugin (used by [F05](../sample-csv-download/feature.md)).
- `z.infer` types — no dual TS declarations.

Out of scope:

- File reading (F13).
- Persistence (F12).
- Notice / UI surfacing (F13).

## Acceptance criteria

1. Valid sample CSV from [SRS §8.2 example](../../../../srs/finance-plugin.md) parses cleanly with all 8 fields populated.
2. Invalid date (`2026-13-99`) yields `{ row, field: 'date', reason: 'invalid date' }`.
3. Future date returns a "not in future" error.
4. `amount = 0` returns "non-zero" error.
5. `currency = 'usd'` returns "ISO 4217 uppercase" error.
6. `amount = 1,234.56` (thousands separator) returns "thousands separator forbidden" error.
7. Empty `category` returns "non-empty" error.
8. Optional `transaction_id` empty parses to `''`; non-empty trimmed.
9. One bad row in a list of valid rows yields a `Result.err` containing exactly one error entry; valid rows are NOT returned (atomic reject — FR-IMPORT-04).
10. Pure-logic Vitest coverage ≥ 80 %.

## Dependencies

- None.
- Backreferences: [context.md — Import](../../context.md#import) and [SRS §8.2 — CSV Schema](../../../../srs/finance-plugin.md).

## Implementation notes

- Zod conventions per [code-style.md — Zod](../../../../standards/code-style.md#zod).
- CSV handling rules per [code-style.md — CSV (papaparse)](../../../../standards/code-style.md#csv-papaparse).
- Reject-at-boundary principle per [best-practices.md — Core Principles](../../../../standards/best-practices.md#core-principles) (Fail Fast).
- Test conventions per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).

## Open questions

- None feature-specific.
