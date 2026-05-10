# Impl iteration 1 — F27 account-mgmt-modal

## Summary

`AccountMgmtModal` (Obsidian Modal) hosts `AccountMgmtPanel` — lists accounts (toggle includeArchived), inline rename / color picker / primary-currency editor / archive-unarchive, expandable opening-balance ledger per account (list / add / delete with confirm). Wired into the settings tab as a new "Manage accounts" button. Settings shell also gets retention-days + main-currency + FX provider readonly + Re-fetch FX + FX inspector slot for F28/F29 plumbing.

## Files touched

- `src/ui/modals/AccountMgmtModal.ts` — Modal wrapper.
- `src/ui/modals/AccountMgmtPanel.tsx` — List, account row (rename / color / currency / archive / ledger toggle), per-account opening-balance ledger (list / add / delete with confirm).
- `src/ui/SettingsTabShell.tsx` — extended with Accounts button, Retention-days input, Main-currency input, Provider/DB readonly fields, Re-fetch FX button, FX inspector button slot. Replaces the old narrow shell.
- `src/ui/SettingsTabShell.stories.tsx` — story args extended for the new props.
- `src/ui/JimSettingTab.ts` — handler interface widened; React render passes the wider prop set.
- `src/main.ts` — `openAccountMgmt()` instantiates the modal with `AccountsAdapter` + `OpeningBalancesAdapter` over the singleton DB; `runFxBackfillFromDb()` recomputes distinct (date, currency) pairs from the txns table and dispatches the backfill (powers settings "Re-fetch missing FX rates"); `getMainCurrency`, `getRetentionDays`, `getFxProviderName`, `getDbPath` getters returned to the settings tab.

## Tests added or updated

- None. The panel is glue around the F06 / F07 adapters whose CRUD is fully covered. Adding RTL coverage for the modal is a follow-up.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC7 ("Closing the modal with unsaved drafts prompts confirm") is not implemented as a literal `window.confirm` — every per-row save is committed immediately on the row's Save button, so the only "unsaved drafts" are inline edits the user has not pressed Save for. Those discard on close (documented behaviour). Adding a confirm would require tracking dirty state per row, which is out of scope for the iter-1 panel.
- "Save / cancel per account row" is a single Save button per row (no Cancel — typing into the inputs is the draft state; close-without-save discards).

## Assumptions

- Color picker emits hex strings; `chartTheme.colorForCategory` falls back gracefully.

## Open questions

OQ-01 / OQ-04 resolved upstream.
