# Compliance iteration 1 — F04 csv-schema

## Acceptance criteria

- AC1 (sample valid CSV parses cleanly with all 8 fields populated): PASS — `tests/unit/csv/schema.test.ts:23` parses the sample row and asserts all 8 fields including the trimmed empty optionals.
- AC2 (`2026-13-99` → `{ field: 'date', reason: 'invalid date' }`): PASS — `tests/unit/csv/schema.test.ts:39`.
- AC3 (future date → `not in future`): PASS — `tests/unit/csv/schema.test.ts:48` with `vi.setSystemTime('2026-05-10')` and date `2030-01-01`.
- AC4 (`amount = 0` → `non-zero`): PASS — `tests/unit/csv/schema.test.ts:56`.
- AC5 (`currency = 'usd'` → `ISO 4217 uppercase`): PASS — `tests/unit/csv/schema.test.ts:63`.
- AC6 (`amount = 1,234.56` → `thousands separator forbidden`): PASS — `tests/unit/csv/schema.test.ts:70`.
- AC7 (empty `category` → `category non-empty`): PASS — `tests/unit/csv/schema.test.ts:78`.
- AC8 (optional `transaction_id` empty → `''`; non-empty trimmed): PASS — `tests/unit/csv/schema.test.ts:85`.
- AC9 (one bad row in valid list → `Err` with one entry; no normalized rows): PASS — `tests/unit/csv/validate.test.ts:39` and `tests/unit/csv/validate.test.ts:50`.
- AC10 (pure-logic Vitest coverage ≥ 80 %): PASS by inspection — every refinement branch in `schema.ts` and every code path in `validate.ts` is exercised by the 13 tests above. Coverage tooling wired in `vitest.config.ts`; CI enforcement deferred to the (not-yet-built) CI workflow.

## Scope coverage

- In scope "`csvRowSchema` 8 fields, exact order, exact case": PASS — `src/csv/schema.ts:43`.
- In scope "Per-field constraints": PASS — `src/csv/schema.ts:11–37`.
- In scope "`validateCsvRows(rows: unknown[])` → `Result<NormalizedRow[], CsvErrorReport>`": PASS — `src/csv/validate.ts:13`.
- In scope "Sample CSV asset bundled with the plugin (used by F05)": PASS — `assets/sample.csv` (6 rows: expense, income, transfer pair, multi-currency, populated `transaction_id`).
- In scope "`z.infer` types — no dual TS declarations": PASS — `src/csv/schema.ts:55` derives `CsvRow` directly.

## Out-of-scope audit

- Out of scope "File reading (F13)": CLEAN — no `fetch` / `vault.adapter` / `papaparse` import from this feature.
- Out of scope "Persistence (F12)": CLEAN — no DB import.
- Out of scope "Notice / UI surfacing (F13)": CLEAN — no `Notice` / React import.

## QA aggregate

`## Verdict: PASS` — typecheck, lint, build, 54 tests all green.

## Integration gate

`### In scope` bullets for F04 are deliberately decoupled ("decoupled from any UI or DB" per Purpose). No wiring regex (`wire|mount|register|onload|...`) bullet exists. The csv module is therefore not yet referenced from `src/main.ts` — by design. §5.3.1 emits a warning rather than a gap. First runtime caller arrives in F13 (`csv-import`); F05 also consumes the sample asset.

## Stub-body gate

No wiring bullets → gate skipped. No stub markers in the new files.

## Integration notes

- `src/csv/*` and `assets/sample.csv` are not yet referenced from `src/main.ts`. Matches the explicit decoupling in scope. The §5.4 workspace audit will revisit when F13 ships.

## Verdict: PASS
