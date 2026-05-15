# Impl iteration 1 — F03 categories-widget

## Summary

`CategoriesPanel` React widget (under `src/ui/widgets/`) mounted in the dashboard via a new optional `categoriesPanel` slot on `DashboardShell` — visible between the `FilterBar` and the transactions table. Add / rename / remove with inline confirms, system-row guards, usage counts. Collapsed state lives in a Zustand `uiPrefsStore` whose value is hydrated from / persisted to plugin settings (`JimSettings.ui`) — implements OQ-F03-3 (per-vault via `loadData/saveData`). Settings tab gets a "Manage categories" button that opens the FinanceView, expands the panel, and scrolls/focuses its header (`#jim-categories-panel-header`).

## Files touched

- `src/state/uiPrefsStore.ts` — new Zustand store with hydrate + toggle + persistor hook.
- `src/state/index.ts` — re-exports.
- `src/ui/widgets/CategoriesPanel.tsx` — main component, `AddCategoryForm`, `CategoryRow`, `RemoveConfirm`, error formatter; aria-expanded, aria-labels, keyboard toggle.
- `src/ui/widgets/CategoriesPanel.stories.tsx` — 13 Storybook variants covering every ui.md state.
- `src/testing/categoryAdapterFixtures.ts` — `FakeCategoriesAdapter` + populated/empty/large fixtures.
- `src/ui/dashboard/DashboardShell.tsx` — new `categoriesPanel` slot rendered between `FilterBar` and table-section (also in empty branch).
- `src/ui/dashboard/FinanceViewBody.tsx` — instantiates `CategoriesAdapter` in `adapters` memo, threads `notify` prop, renders the panel slot wired to `refresh()`.
- `src/ui/FinanceView.ts` — adds `notify` + `focusCategoriesPanel()` (scrolls + focuses the panel header).
- `src/ui/SettingsTabShell.tsx` — adds `onManageCategories` prop and a `Manage categories` button section.
- `src/ui/SettingsTabShell.stories.tsx` — adds `onManageCategories: fn()` arg.
- `src/ui/JimSettingTab.ts` — threads `onManageCategories` through.
- `src/main.ts` — extends `JimSettings.ui`, hydrates the store from saved settings, sets a persistor that writes back via `saveData`, threads `notify` into FinanceView, adds `openCategoriesPanel()` handler for the settings button, clears persistor on unload.
- `src/styles.css` — scoped `.jim-categories-panel`, `.jim-categories-row`, `.jim-categories-row__confirm` rules; uses Obsidian CSS vars; no hard-coded hex; all scoped under `.jim-root`.

## Tests added or updated

- `tests/unit/state/uiPrefsStore.test.ts` — default state, hydrate, toggle, persistor receives next state, clearing persistor stops notifications.
- `tests/unit/widgets/categoriesPanel.test.ts` — drives `FakeCategoriesAdapter` through add/rename/remove paths used by the widget logic (system reject, in-use reject, reassign-on-remove counters, duplicate reject).

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- The collapsed flag is persisted via the existing Obsidian `loadData/saveData` (OQ-F03-3 working assumption) rather than via Zustand's `persist` middleware on localStorage. Reasoning: vault-scoped persistence matches the standards doc and existing settings pattern; localStorage is per-app not per-vault. `setUiPrefsPersistor` keeps the store decoupled from Obsidian APIs (NFR: state layer never imports `obsidian`).
- The "Manage categories" entry point uses an imperative `focusCategoriesPanel()` method on `FinanceView` (DOM query for `#jim-categories-panel-header`) rather than a callback prop, mirroring the existing `setMainCurrency` / `setChartPalette` imperative methods.

## Assumptions

- The header acts as an `aria-expanded` button (role=button + tabIndex=0 + key Enter/Space toggles). No native `<button>` because the icon + title + count cluster reads better as a row.
- Notice copy uses passive past-tense (`Renamed "X" → "Y" (N transactions updated).`) consistent with the existing notify helpers in `src/adapters/notify.ts`.

## Open questions

- None blocking.
