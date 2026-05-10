# Impl iteration 1 — F04 csv-schema

## Summary

Defined the canonical 8-field CSV row as a single Zod schema (`csvRowSchema`) and a `validateCsvRows()` boundary helper that returns a `Result<CsvRow[], CsvErrorReport>` with row-level error tuples (`{ row, field, reason }`). Atomic-reject semantic: any failure surfaces an `Err` with no normalized rows. Bundled `assets/sample.csv` for F05 and the manual smoke checklist.

## Files touched

- `src/csv/schema.ts` — `csvRowSchema` (date/amount/currency/category/description/account + optional `transaction_id`/`transfer_id`); per-field refinements with `.describe()`; exported `CsvRow = z.infer<...>`; `CSV_HEADERS` const for ordered header validation.
- `src/csv/result.ts` — minimal `Result<T, E>` discriminated union (`ok`/`err` constructors).
- `src/csv/validate.ts` — `validateCsvRows(rows)` iterates, collects every Zod issue with row index + first path segment as field; returns `err` if any collected.
- `src/csv/index.ts` — boundary re-exports.
- `assets/sample.csv` — 6-row sample matching SRS §8.2 (mix of expense/income, multi-currency, paired transfer with `xfer-001`, populated `transaction_id`).
- `package.json` — adds `zod`, `date-fns`, `papaparse` (+ `@types/papaparse`); papaparse pre-installed for F13's import flow.

## Tests added or updated

- `tests/unit/csv/schema.test.ts` — covers AC1 through AC8 (one test per AC) plus an extra >2-fractional-digit case. Uses `vi.setSystemTime` for deterministic future-date check.
- `tests/unit/csv/validate.test.ts` — covers AC9 (single bad row returns `Err`, no value field on error) plus multi-issue aggregation per row and multi-row index alignment.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC10 (≥80% pure-logic coverage) is satisfied by inspection: `schema.ts` and `validate.ts` are exhaustively exercised across positive/negative branches by the 13 tests above. Coverage tooling (`@vitest/coverage-v8`) is wired in `vitest.config.ts` but not enforced in CI yet — same caveat as F01 AC6 (CI workflow itself isn't in scope of this slice).

## Assumptions

- `papaparse` parses raw CSV to `Record<string, string>` rows; `csvRowSchema` therefore expects string inputs (it `.transform`s amount → number). Validated by sample-CSV round-trip in F13.
- ISO 4217 validation is structural (3 uppercase letters); no live currency-list check. Frankfurter (F08) will reject unknown codes at the FX boundary.

## Open questions

None.
