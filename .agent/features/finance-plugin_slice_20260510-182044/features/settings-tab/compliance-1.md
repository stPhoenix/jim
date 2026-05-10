# Compliance iteration 1 — F28 settings-tab

## Acceptance criteria (mapped to FR-27 / FR-55 / FR-56)

- Main currency dropdown / input: PASS — `SettingsTabShell.tsx` + `changeMainCurrency` handler.
- Retention days: PASS — input bound to `settings.retentionDays`; `runRetentionSweep` reads it.
- FX provider readonly: PASS — `Provider: Frankfurter (...)` row in `SettingsTabShell`.
- DB path readonly: PASS — `DB path: .jim/finance/db.sqlite`.
- Re-fetch missing FX rates: PASS — `onRefetchFx` → `runFxBackfillFromDb`.
- Download sample CSV: PASS — F05 button surfaced.
- Open FX rate inspector: PASS — F29 modal launcher.
- Run retention sweep now: PASS — F17 manual trigger.
- Currency-switch triggers FX backfill + re-render with no recompute of stored rows: PASS — `changeMainCurrency` → backfill + `setViewState` reopen; `original_amount` / `original_currency` columns are immutable per F12 AC3 (adapter rejects updates to those fields).

## Scope coverage

- All in-scope bullets implemented.

## Out-of-scope audit

- All previous out-of-scope items remain CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` references every settings hook; `JimSettingTab` consumes them via `JimSettingTabHandlers`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
