# Impl iteration 1 — F08 mcp-tool-csv-inspect

## Summary

Shipped `csv_inspect`. `src/mcp/tools/csvInspect.ts` resolves the requested `vaultRelCsvPath` through F05's traversal guard, reads the file via the injected `readText`, sniffs UTF-8/UTF-16 BOM (`detectEncoding`), auto-detects delimiter across `,`/`;`/`\t`/`|` (`detectDelimiter`), runs `Papa.parse` with `header: true, skipEmptyLines: 'greedy'`, then builds a deterministic `CsvProfile`: header order preserved, sample rows = first 5 + seeded-random 5 from the middle + last 5 (seeded via FNV-1a hash of `headers + rowCount` → mulberry32), per-column profile with `typeGuess`, `dateFormatCandidates` (≥80% match, ranked by ratio, drawn from a 10-format candidate list), `numericSign` (positive/negative/mixed/none), `currencyHints` (ISO whitelist), `emptyRatio`, `distinctSampleValues` (capped at 20, insertion-order preserved). When `slug` is supplied, writes `profile.json` via F05's `writeStructured` (temp + rename). Input parsed defensively — bad shapes throw `-32602 invalid-input`.

## Files touched

- `src/mcp/types.ts` — `CsvProfile`, `ColumnProfile`, `ColumnTypeGuess`, `CsvDelimiter`, `CsvEncoding`.
- `src/mcp/tools/csvInspect.ts` — new tool module.
- `src/main.ts` — `registerCsvInspectTool` wired with the live `app.vault.adapter` as `fs` + `readText`.

## Tests added or updated

- `tests/unit/mcp/tools.csvInspect.test.ts` (13):
  - Out-of-vault → `-32016`.
  - Two consecutive calls produce byte-equal `JSON.stringify(profile)`.
  - Headers + rowCount + delimiter + encoding correctness.
  - Date column detects `yyyy-MM-dd` as top candidate.
  - Amount column → `number` + `mixed` sign + EUR currency hint.
  - `distinctSampleValues` capped at 20 with order preserved (30-row fixture).
  - Persists `profile.json` to workdir when slug provided (and `.tmp` cleaned).
  - `CSV_INSPECT_NAME === 'csv_inspect'`.
  - `detectDelimiter` table-driven across `,`/`;`/`\t`/`|`.
  - `detectEncoding` UTF-8 BOM, UTF-16 BOM, empty → `unknown`.

## Deviations

None.

## Assumptions

- Per FR-07 default + OQ on date-format ranking, we surface only the _names_ (no numeric match-ratio) in `dateFormatCandidates`, ordered by ratio descending.
- The 10-format date candidate list (`yyyy-MM-dd`, `dd/MM/yyyy`, `MM/dd/yyyy`, `yyyy/MM/dd`, `dd-MM-yyyy`, `MM-dd-yyyy`, `dd.MM.yyyy`, plus three ISO datetime variants) covers the formats Jim's import pipeline already accepts.
- `currencyHints` uses an explicit whitelist of ~31 common ISO codes; non-whitelisted three-letter tokens are ignored to avoid false positives like `INV` (invoice).
- The <1 s NFR-03 budget on a 10 k-row CSV is structural (single-pass per-column profile + Papa.parse synchronous mode); no synthetic timing assertion added.

## Open questions

OQ-08 (numeric match-ratio surface) deferred.
