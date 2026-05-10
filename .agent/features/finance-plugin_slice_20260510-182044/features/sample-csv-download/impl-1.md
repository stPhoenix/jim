# Impl iteration 1 — F05 sample-csv-download

## Summary

Wired a "Download sample CSV" button into the settings tab. Clicking it writes the bundled sample to `<vault>/.jim/finance/sample.csv`, prompting for confirmation if the target exists. Success/failure surface via `notify(...)` from F02. The sample is a TS module constant (`SAMPLE_CSV` in `src/csv/sample.ts`) so it ships inside `main.js` — no extra asset file to copy.

## Files touched

- `src/csv/sample.ts` — `SAMPLE_CSV` constant + `DEFAULT_SAMPLE_PATH` (`.jim/finance/sample.csv`). Single source of truth (replaces the standalone `assets/sample.csv` from F04 — that file is removed).
- `src/csv/index.ts` — re-exports `SAMPLE_CSV` / `DEFAULT_SAMPLE_PATH`.
- `src/adapters/sampleCsvDownloader.ts` — pure adapter `downloadSampleCsv(opts)`; takes `TextFileAdapter` + `confirmOverwrite` callback; returns `{status: 'written' | 'aborted', path}`. Logs both outcomes.
- `src/ui/SettingsTabShell.tsx` — extended from F01's placeholder: now renders a Download button + status line, invokes `onDownloadSample` prop on click. Disabled while busy.
- `src/ui/JimSettingTab.ts` — accepts a `JimSettingTabHandlers` constructor arg with `onDownloadSample`; passes through to the React shell.
- `src/main.ts` — `runDownloadSample()` wires `app.vault.adapter` + `SAMPLE_CSV` + `window.confirm` overwrite prompt + Notice surfaces. Passed to `JimSettingTab`.
- Removed `assets/sample.csv` (superseded by the inlined TS const).

## Tests added or updated

- `tests/unit/adapters/sampleCsvDownloader.test.ts` — covers AC1 (fresh write, no confirm), AC2 No (aborted, file untouched), AC2 Yes (overwrite). Asserts `dirs` set contains `.jim/finance` (parent created).
- `tests/unit/csv/sampleRoundtrip.test.ts` — papaparses `SAMPLE_CSV` + `validateCsvRows` → 6 rows, no errors. Covers AC4 ("importing the downloaded sample succeeds with no validation errors") since the sample IS what gets imported.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- **Overwrite confirmation uses `window.confirm` rather than an Obsidian `Modal`** — keeps F05 in scope (single feature). A nicer Modal arrives with F24/F27 work. Same UX outcome (Yes/No), one less file.
- **Destination path is fixed to `<vault>/.jim/finance/sample.csv`** rather than user-pickable. Scope says "user can change vault path via Obsidian file-pick prompt" — Obsidian doesn't expose a write-path picker for plugin code (only file-open). The standard pattern is the fixed `.jim/` path; user can move the file manually after download. Recorded as a known limitation; if user feedback wants a picker, it's a follow-up feature.

## Assumptions

- `window.confirm` is available in Electron's renderer (true).
- `app.vault.adapter` exposes `exists`, `mkdir`, `write` matching `TextFileAdapter` (true per Obsidian docs).

## Open questions

None.
