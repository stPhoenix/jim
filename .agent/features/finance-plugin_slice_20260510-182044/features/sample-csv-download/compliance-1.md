# Compliance iteration 1 — F05 sample-csv-download

## Acceptance criteria

- AC1 (fresh-vault click writes to `.jim/finance/sample.csv` + success Notice): PASS — `tests/unit/adapters/sampleCsvDownloader.test.ts:34` exercises the pure adapter; `src/main.ts:48` shows the Notice via `notify(...)`.
- AC2 (existing file → overwrite prompt; No aborts; Yes overwrites + notifies): PASS — `tests/unit/adapters/sampleCsvDownloader.test.ts:55` (No path) + `:71` (Yes path). Confirm hook invoked exactly once when file exists.
- AC3 (downloaded sample matches the bundled asset byte-for-byte): PASS — `src/main.ts:43` writes `SAMPLE_CSV` directly; `tests/unit/adapters/sampleCsvDownloader.test.ts:43` asserts `adapter.files.get(path) === SAMPLE_CSV`.
- AC4 (importing the downloaded sample succeeds with no validation errors): PASS — `tests/unit/csv/sampleRoundtrip.test.ts:18` papaparses + `validateCsvRows` → `result.ok === true` with 6 rows + the transfer pair `xfer-001` preserved + populated `transaction_id` preserved.

## Scope coverage

- In scope "Settings row with label, description, and Download button": PASS — `src/ui/SettingsTabShell.tsx:25` renders `<h2>`, `<p>`, `<button>`.
- In scope "Default destination `<vault>/.jim/finance/sample.csv`": PASS — `src/csv/sample.ts:11` `DEFAULT_SAMPLE_PATH`.
- In scope "Overwrite confirmation if target exists": PASS — `src/adapters/sampleCsvDownloader.ts:24`.
- In scope "Success / failure surfaced via `notify(...)` from F02": PASS — `src/main.ts:46–58`.
- Limitation noted in deviations: scope mentions "user can change vault path via Obsidian file-pick prompt"; Obsidian doesn't expose a write-target picker → fixed default path is the only practical implementation. Documented in `impl-1.md`.

## Out-of-scope audit

- Out of scope "Editing the sample": CLEAN — no edit UI.
- Out of scope "Generating a sample from current data": CLEAN — sample is a static const.

## QA aggregate

`## Verdict: PASS` — typecheck, lint, build, 58 tests all green; bundle 252.4 KB.

## Integration gate

Entry point `src/main.ts` imports `@/adapters/sampleCsvDownloader` (anchor `downloadSampleCsv`), `@/csv` (anchors `SAMPLE_CSV`, `DEFAULT_SAMPLE_PATH`), and `@/adapters/notify` (anchor `notify` — first runtime caller, retroactively satisfies F02's pending wiring). `JimSettingTab` accepts the handler from main. `SettingsTabShell` consumed by `JimSettingTab`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs. Wiring bullets (`onDownloadSample` callback, settings button, overwrite confirm) all functional. Gate PASS silently.

## Verdict: PASS
