# F02 — Suggestion-window setting

## Purpose

Expose the suggestion-window control in the Obsidian settings tab so the user can disable suggestions (`D = 0`) or widen / narrow the date tolerance (`D ∈ [0, 30]`, default `5`). Persists to the existing `settings` key/value table under `transfer_suggestion_window_days` — no schema change. Backs [FR-TS-19](../../context.md#settings) and [FR-TS-22](../../context.md#persistence--state).

## Scope

In scope:

- Add an integer input field to the settings tab labelled `"Transfer suggestion window (days)"` with help text `"Maximum days between two CSV rows for them to be suggested as a transfer pair. Set to 0 to disable suggestions."`.
- Validate value: integer, clamp to `[0, 30]`; reject NaN / non-integer by reverting to last persisted value with a `Notice`.
- Read default `5` when key absent.
- Write to the existing settings k/v row on commit (debounced or on-blur, matching the rest of the settings tab).
- Surface the current value via a Zustand-friendly selector so F03 can subscribe to changes.

Out of scope:

- Triggering candidate regeneration on change (owned by F03; this feature only persists the value).
- UI for keyword list editing (SRS Open Q 1 — deferred to v2).
- Per-account opt-out toggles.
- Any panel UI (owned by F05).

## Acceptance criteria

1. Opening the settings tab shows a numeric input pre-populated with the persisted value, or `5` if no row exists. Traces to [FR-TS-19](../../context.md#settings).
2. Setting the field to `0` and committing persists `transfer_suggestion_window_days = "0"` to the settings table. Traces to [FR-TS-22](../../context.md#persistence--state).
3. Setting the field to `30` and committing persists `"30"`. Traces to [FR-TS-19](../../context.md#settings).
4. Entering `-1`, `31`, `3.5`, or non-numeric input does not persist; the field reverts and a `Notice` describes the valid range. Traces to [FR-TS-19](../../context.md#settings).
5. No new sqlite tables, columns, or indexes are added in this feature. Traces to [FR-TS-21](../../context.md#persistence--state).
6. Reading the value via the exported selector is reactive — subscribers re-run on persist. Traces to [FR-TS-18](../../context.md#ui) by analogy and [FR-TS-20](../../context.md#settings) (trigger mechanism actually wired by F03).

## Dependencies

- Depends on: none (settings tab and `settings` table already exist).
- Will be consumed by [F03 suggestion-store](../suggestion-store/feature.md) (reads the value, subscribes to changes).
- Context anchors:
  - [Settings](../../context.md#settings) — FR-TS-19, FR-TS-20.
  - [Persistence & state](../../context.md#persistence--state) — FR-TS-21, FR-TS-22.

## Implementation notes

- Settings tab host: [src/runtime](../../../../../src/runtime/) and React tree under [src/ui/SettingsTabShell.tsx](../../../../../src/ui/SettingsTabShell.tsx) — extend the existing settings tree, do not introduce a new tab.
- Settings persistence pattern (existing `settings` k/v + `loadData` mirror): [tech-stack.md › Storage Layout](../../../../standards/tech-stack.md) and [code-style.md › sql.js / SQLite](../../../../standards/code-style.md).
- Zod schema for the parsed value at the form boundary per [code-style.md › Zod](../../../../standards/code-style.md).
- Field component conventions (Tailwind utilities, scope under `.jim-root`): [code-style.md › Styling](../../../../standards/code-style.md).
- Selector lives in the existing UI prefs / settings store under [src/state](../../../../../src/state/) per [code-style.md › Zustand](../../../../standards/code-style.md) — pick the store that already holds settings-derived values; do not create a new mega-store.
- Notice for invalid input via Obsidian `Notice` per [code-style.md › Obsidian Plugin Patterns](../../../../standards/code-style.md).

## Open questions

- Which existing store owns settings-derived values today? The slice expects either the existing settings store or a thin selector layer — implementer to confirm by reading [src/state/index.ts](../../../../../src/state/index.ts).
- Should the field also surface the current candidate count as feedback (e.g. `"Window 5 days · 3 suggestions"`)? Defer — counts belong to the panel UI (F05).
