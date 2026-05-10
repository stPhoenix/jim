# Impl iteration 1 — F28 settings-tab

## Summary

Settings tab now hosts every section called out in scope: Main currency input, Retention days input, FX provider readonly, DB path readonly, Re-fetch missing FX rates button, Open FX rate inspector link, Manage accounts link, Run retention sweep, Import CSV, Download sample CSV. Settings persist via `loadData` / `saveData`. Switching main currency triggers an FX backfill against all distinct (date, currency) pairs in the DB and re-opens the FinanceView so widgets pick up the new currency without recomputing stored rows.

## Files touched

- `src/main.ts` — `JimSettings` interface (`mainCurrency`, `retentionDays`); load on `onload` from `loadData`; persist via `saveData` on every setter; `changeMainCurrency()` triggers backfill + view re-open Notice; `runRetentionSweep` now reads `this.settings.retentionDays`; `runImportCsv`'s converter uses `this.settings.mainCurrency`; settings-tab handlers wired to the live state.
- (Settings UI surface is the F27-extended `SettingsTabShell` + `JimSettingTab`; F28 adds the persistence + change handlers.)

## Tests added or updated

- None new — the behaviour is settings persistence + downstream wiring; the underlying functions (`backfillFxRates`, `loadData/saveData`) are covered by F14 unit tests and Obsidian's framework respectively. Manual smoke per the SRS checklist verifies the currency-switch flow.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Currency-switch re-open uses `setViewState(...)` to force a re-render path (the React tree reads `mainCurrency` from the constructor-time props so a mount cycle is the cleanest way to pick up the new value). A live React Context for settings would avoid the reopen but adds churn; revisit if the refresh feels sluggish.

## Assumptions

- `app.loadData` / `app.saveData` (via the Plugin base class) round-trip the `JimSettings` shape unchanged (true; they go through JSON.stringify/parse).

## Open questions

None.
