# Impl iteration 1 — F02 suggestion-window-setting

## Summary
Adds a "Transfers" section to the existing settings tab carrying a single `SuggestionWindowField` that reads/writes `transferSuggestionWindowDays` from a new Zustand slice `useSuggestionSettingsStore`. The store mirrors the existing `useUiPrefsStore` persistor pattern (state + actions + DEFAULT + `setPersistor`) and is hydrated/wired in `JimPlugin.onload`. The settings value is persisted through Obsidian's `Plugin.loadData/saveData` JSON store via a new `suggestions` block in `JimSettings` — see "Deviations" below.

## Files touched
- `src/state/suggestionSettingsStore.ts` — new Zustand store, `suggestionWindowSchema` (Zod), default constants.
- `src/state/index.ts` — re-export new store + schema + constants.
- `src/ui/SuggestionWindowField.tsx` — new field component with on-blur/Enter commit, invalid-input revert + Obsidian `Notice`.
- `src/ui/SuggestionWindowField.stories.tsx` — Storybook coverage with 8 variants spanning every state in `ui.md`'s state machine.
- `src/ui/SettingsTabShell.tsx` — new `Transfers` `SettingsSection` hosting the field; props extended with `transferSuggestionWindowDays` + `onChangeTransferSuggestionWindowDays`.
- `src/ui/SettingsTabShell.stories.tsx` — pass required new prop + change handler stub.
- `src/ui/JimSettingTab.ts` — plumb the new getter/setter pair.
- `src/main.ts` — extend `JimSettings.suggestions: SuggestionSettingsState`, normalize on load (rejects out-of-range stored values back to default 5), hydrate the store on `onload`, register persistor, clean up in `onunload`. `getTransferSuggestionWindowDays` / `onChangeTransferSuggestionWindowDays` route through the store; persistor mirrors the value into `JimSettings.suggestions` and `saveData`s.
- `tests/unit/state/suggestionSettingsStore.test.ts` — store + schema unit tests.

## Tests added or updated
- `tests/unit/state/suggestionSettingsStore.test.ts` — covers AC2 (persist `0`), AC3 (persist `30`), AC4 (reject `-1`, `31`, `3.5`, NaN — no state change, no persistor call), AC6 (subscribing to changes via the store hook).

## Addressed gaps from previous iteration
Not applicable — first iteration.

## Deviations from feature.md
- FR-TS-22 and context.md mention "existing `settings` key/value table" in sqlite, but the current codebase (per `src/db/migrations.ts`) ships **no** `settings` table — all plugin settings (`mainCurrency`, `retentionDays`, `chartPalette`, `mcp`, `ui`) live in Obsidian's `Plugin.loadData/saveData` JSON store via the `JimSettings` interface in `src/main.ts`. This is the *de-facto* existing settings mechanism. Implementing per spec literal would introduce a new sqlite table (explicitly forbidden by FR-TS-21 "No new sqlite tables, columns, or indexes"). Resolution: persist `transferSuggestionWindowDays` under `JimSettings.suggestions.transferSuggestionWindowDays`, matching every other plugin setting. No new sqlite tables; AC5 (no new tables/columns/indexes) honoured.

## Assumptions
- The store persistor is invoked only on valid changes — invalid inputs short-circuit before `set()` and before the persistor fires.
- The `Notice` constructor is available because the field imports `obsidian` directly; in Storybook the `obsidian` alias resolves to the stub mock that records calls. Tests don't need the field rendered — they cover the schema + store logic that the field commits through.

## Open questions
- Whether to migrate any pre-existing user data that may have a `transferSuggestionWindowDays` string in their `data.json` from manual editing — moot in practice; the normaliser silently coerces to default `5`.
