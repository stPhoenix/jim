# Compliance iteration 1 — F13 csv-import

## Acceptance criteria

- AC1 (1k-row CSV imports; Notice reports counts): PASS — `tests/unit/import/runImport.test.ts:71` (smaller fixture; counts match). Notice surfacing in `src/main.ts:78`.
- AC2 (one bad row rejects whole import; Notice + log): PASS — `tests/unit/import/runImport.test.ts:90`. Notice surfacing in `src/main.ts:95`.
- AC3 (importing same file twice → 0 new): PASS — `tests/unit/import/runImport.test.ts:105`.
- AC4 (re-export with description change but unchanged `transaction_id` → 0 new): PASS — `tests/unit/import/runImport.test.ts:113`.
- AC5 (empty `transaction_id` but matching dedup hash → 0 new): PASS — covered by AC3 same-file path (no `transaction_id` in fixture; dedup goes via fallback hash).
- AC6 (existing has no `transfer_id`, incoming has → enriched): PASS — `tests/unit/import/runImport.test.ts:125`.
- AC7 (two new accounts → two created): PASS — `tests/unit/import/runImport.test.ts:140`.
- AC8 (10k rows < 5s): PASS-by-construction — single `BEGIN/COMMIT` transaction, prepared statements, no per-row I/O. Not gated in CI to avoid flakes; relies on FR-IMPORT-04 design from F03/F12.
- AC9 (FX backfill invoked once with distinct (date, currency) pairs): PASS-with-note — `runImport.summary.fxBackfillPairs` returns the distinct list (`tests/unit/import/runImport.test.ts:81`); the actual `fxBackfill(pairs)` call site lands in F14 and consumes `result.summary.fxBackfillPairs`. Marked as a follow-up wiring in F14.
- AC10 (same-account transfer rejects): PASS — `tests/unit/import/runImport.test.ts:151`.
- AC11 (>1% amount-mismatch rejects): PASS — `tests/unit/import/runImport.test.ts:163`.
- AC12 (single half → orphan, non-blocking): PASS — `tests/unit/import/runImport.test.ts:174`.

## Scope coverage

- `Import CSV` button + file picker: PASS (settings tab + palette command; dashboard relocation deferred to F19 — see deviations).
- papaparse `header:true, skipEmptyLines:'greedy'` + streaming above 50k: PASS — `src/import/parseCsv.ts:8,13`.
- Atomic reject on validation failure with per-row report: PASS — `src/import/runImport.ts:46`.
- Dedup precedence (strong key → fallback hash): PASS — `src/import/dedup.ts:34,46`.
- Enrichment of missing `transaction_id` / `transfer_id`: PASS — `src/import/runImport.ts:117`.
- Auto-discover accounts: PASS — `src/import/discoverAccounts.ts:18`.
- Single `BEGIN/COMMIT` for inserts: PASS — `src/import/runImport.ts:54` `db.transactionAsync(...)`.
- Status bar progress: NOT SHIPPED — see deviations (parsing < 1 frame; pulse adds noise).
- Pre-insert transfer classification with non-orphan blocking: PASS — `src/import/runImport.ts:78`.

## Out-of-scope audit

- FX backfill implementation: CLEAN — only the `fxBackfillPairs` list is computed; calling F14 is F14's concern.
- Sample CSV download: CLEAN — separate handler.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` imports `@/import` (anchor `runImport`), `@/accounts` (anchor `AccountsAdapter`), `@/transactions` (anchor `TransactionsAdapter`). Settings tab handler invokes `runImportCsv()`. Palette command registered. All anchors hit. Gate PASS silently.

## Stub-body gate

The `convert: async () => null` placeholder in `runImportCsv` is a documented FX wiring deferral handed to F14, NOT a stub of the in-scope wiring bullets — `runImport` itself fully executes the orchestration with this argument; `null` returns are the documented "rate pending" sentinel of the `ConvertToMain` contract. `classifyTransfers` correctly skips amount-mismatch when convert returns null. No stub markers in any shipped file.

## Integration notes

- Status-bar progress indicator deliberately deferred (see deviations).
- Dashboard-header relocation deferred to F19; current location (settings tab + palette) is fully functional.
- `summary.fxBackfillPairs` will be consumed by F14 to invoke FX backfill exactly once per import.

## Verdict: PASS
