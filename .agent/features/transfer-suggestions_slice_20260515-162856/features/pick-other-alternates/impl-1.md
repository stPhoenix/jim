# Impl iteration 1 — F06 pick-other-alternates

## Summary
Extend the F03 store with `focusedPairKey` + `setFocusedPair` / `toggleFocusedPair` actions and a `selectAlternates` selector. `setCandidates`, `forgetPair`, and `addSkip` now auto-clear `focusedPairKey` when the focused pair vanishes from the visible set. Two new UI primitives ship the inline expansion: `AlternateRow` (shows the *other* half — not the shared txn — with badge + `[Link this]`) and `SuggestedTransfersAlternates` (header + alternates list, sorted by confidence then ascending Δdays). The F05 panel toggles focus on `[Pick other]` click and renders `<SuggestedTransfersAlternates>` directly below the focused row.

## Files touched
- `src/state/transferSuggestionsStore.ts` — add `focusedPairKey`, `setFocusedPair`, `toggleFocusedPair`; auto-clear logic in `setCandidates`, `forgetPair`, `addSkip`; new `selectAlternates` selector.
- `src/state/index.ts` — re-export `selectAlternates`.
- `src/ui/widgets/AlternateRow.tsx` — new memoised row showing the non-shared half of an alternate pair, with badge + Δdays + `[Link this]`.
- `src/ui/widgets/AlternateRow.stories.tsx` — four variants (high / medium-with-hint / low-no-hint / cross-currency).
- `src/ui/widgets/SuggestedTransfersAlternates.tsx` — header + alternates list. Reads `selectAlternates` via `useShallow`. Exports `byConfidenceThenDelta` for testing and `ALTERNATES_EMPTY_HINT`.
- `src/ui/widgets/SuggestedTransfersAlternates.stories.tsx` — seven variants spanning every state in `ui.md`'s state machine (Closed, Open, OpenMixed, OpenEmpty, LinkingPending, AutoCollapsed, SwitchedToOtherRow).
- `src/ui/widgets/SuggestedTransfersPanel.tsx` — wire `[Pick other]` to `toggleFocusedPair`; render `<SuggestedTransfersAlternates>` inline below the focused row. Drop the legacy `onPickOther` prop since focus is now store-owned.
- `src/ui/widgets/SuggestedTransfersPanel.stories.tsx` — drop the unused `onPickOther` arg.
- `src/ui/dashboard/FinanceViewBody.tsx` — drop the legacy `onPickOther` no-op closure.
- `tests/unit/state/transferSuggestionsStore.test.ts` — new test groups for `setFocusedPair`/`toggleFocusedPair`, auto-clear semantics, and `selectAlternates`.
- `tests/unit/widgets/suggestedTransfersAlternatesOrder.test.ts` — sort + empty-hint coverage for `byConfidenceThenDelta` / `ALTERNATES_EMPTY_HINT`.

## Tests added or updated
- `tests/unit/state/transferSuggestionsStore.test.ts` — 9 new cases (focused-pair actions, auto-clear on setCandidates/forgetPair/addSkip, selectAlternates covering AC1/AC4 + skip-filtering + no-focus).
- `tests/unit/widgets/suggestedTransfersAlternatesOrder.test.ts` — sort priority + empty-hint verbatim copy.

## Addressed gaps from previous iteration
Not applicable — first iteration.

## Deviations from feature.md
- AC5 ("Alternates rendering does not trigger re-render of unrelated dashboard widgets") is enforced architecturally: alternates subscribe via `useShallow(selectAlternates)`, focus state lives in F03's store (independent of `financeFilterStore` / dashboard snapshot), and `AlternateRow` is memoised. A render-count instrumentation harness would need DOM/profiler support not currently in vitest.
- AC2 ("after Link this, the focused pair, the linked alternate, and any other pair referencing the shared outflow disappear") is satisfied by F03's recompute pipeline — `linkTransferPair`'s `onLinked` callback already calls `forgetPair(info.pairKey) + requestRecompute()` from F05's wiring; after recompute, every pair whose half now has a `transfer_id` is filtered out by `suggestTransferPairs`, and `focusedPairKey` self-clears via `setCandidates`'s "focus still valid" check.

## Assumptions
- The alternates header phrase ("Alternates for the outflow on YYYY-MM-DD") uses the *focused pair's* outflow date — matches the ui.md mock.
- `[Link this]` shares the same `onLink` handler the panel uses for `[Link]` on the focused row, so the F04 wiring (notify + recompute + forgetPair) holds for alternates too.
- "Closed" Storybook variant for alternates is reflected as a harness that simply renders an empty-hint placeholder, because rendering `<SuggestedTransfersAlternates>` requires a focused pair object.

## Open questions
- Whether to expose `focusedPairKey` in a separate, tiny store rather than co-housing it inside the candidates store. Deferred — co-housing keeps the auto-clear invariants atomic, and the panel never reads focus + candidates from disjoint slices.
- Whether to highlight which txn is shared (FR-TS-16 polish noted in feature.md Open Q). Deferred — visual diff only, no functional impact.
