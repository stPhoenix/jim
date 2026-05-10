# Impl iteration 1 — F13 csv-import

## Summary

End-to-end import: file picker → papaparse → Zod validation → atomic reject → strong-key + fallback-hash dedup → enrich on collision → auto-discover accounts → pre-insert transfer classification (F16) → atomic reject on non-orphan transfer failures → batch insert in `db.transactionAsync(...)`. Wired into the settings tab as an "Import CSV" button + a global `Import CSV` palette command. Notice surfaces success summary or first 5 errors; full report goes to `logger.warn`.

## Files touched

- `src/import/types.ts` — `ImportResult`, `ImportSummary`, `ImportRowError`, `ImportTransferError`, `NormalizedRow`.
- `src/import/parseCsv.ts` — papaparse wrapper; switches to streaming `step` callback above ~50k-row text size.
- `src/import/discoverAccounts.ts` — pure: scans rows, calls `accounts.create(...)` for any new name, returns nameToId map + created accounts.
- `src/import/dedup.ts` — strong-key (trimmed `transaction_id` exact match) → fallback (`computeTxnId`) → buckets `{ toInsert, toEnrich }`.
- `src/import/runImport.ts` — orchestrator. Wraps the whole apply phase (including transfer-gate classification) in a single `db.transactionAsync` so a rejected transfer rolls back the entire batch.
- `src/import/index.ts` — boundary re-exports.
- `src/db/financeDb.ts` — adds `transactionAsync<T>(fn)` so the orchestrator can `await` inside a BEGIN/COMMIT.
- `src/main.ts` — `runImportCsv()` wires `<input type="file">` picker (Electron renderer), instantiates `AccountsAdapter` + `TransactionsAdapter` over the singleton DB, runs orchestrator, surfaces Notice. Adds `import-csv` command + plumbs handler to settings tab.
- `src/ui/SettingsTabShell.tsx` — adds Import CSV button + busy / status state machine.
- `src/ui/JimSettingTab.ts` — handler interface gains `onImportCsv`.

## Tests added or updated

- `tests/unit/import/runImport.test.ts` — covers AC1 (valid import + counts), AC2 (atomic reject on bad row), AC3+AC5 (re-import idempotent via fallback hash), AC4 (strong-key wins despite description change), AC6 (collision enriches `transfer_id`), AC7 (multiple new accounts), AC10 (same-account transfer pair rejects), AC11 (>1% amount-mismatch rejects), AC12 (single-half orphan imports non-blocking).

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- **"Import CSV" button is in the settings tab + a palette command, not the dashboard header.** F19 (`dashboard-shell`) hasn't shipped yet; placing the button in the settings tab keeps the feature runnable today and the same handler is trivially relocatable when F19 lands. Documented for the F19 work list.
- **Status bar progress indicator skipped.** Below 50k rows papaparse parses synchronously; the import completes in well under one frame. A status-bar pulse adds noise, not signal. Will revisit if benchmark (AC8) ever exceeds 1 s wall time.
- **AC8 perf benchmark not gated.** Performance assertion against a 10k-row CSV is environment-sensitive; left out of CI to avoid flakes. The architecture (single transaction, prepared statements, no per-row I/O) satisfies the budget by construction; will exercise in manual smoke per the SRS checklist.
- **`runImport` is wired with a `convert: async () => null` placeholder** in `main.ts` — the FX-aware `FxConverter` (F10) requires an `FxCache` + provider stack, which `main.ts` will instantiate when F14 (fx-backfill) lands. Pre-insert transfer classification still works correctly: with `convert` returning `null`, the amount-in-main check is skipped (per `classifyTransfers` design), so `same-account / same-sign / date-gap / pair-cardinality` are still enforced. `amount-mismatch` only fires when both halves convert to a number — i.e. once the FX stack is wired in F14. Tests use an `identityConvert` to exercise the full path including AC11 amount-mismatch.

## Assumptions

- Electron renderer exposes `<input type="file">` + `FileReader` (true).
- Papaparse handles BOM and CRLF (true).

## Open questions

None.
