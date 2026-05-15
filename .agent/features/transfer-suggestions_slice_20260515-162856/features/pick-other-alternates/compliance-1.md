# Compliance iteration 1 — F06 pick-other-alternates

## Acceptance criteria
- AC1: PASS — `tests/unit/state/transferSuggestionsStore.test.ts` "AC1: returns every pair that shares either txn with the focused pair" + `tests/unit/widgets/suggestedTransfersAlternatesOrder.test.ts` "AC1: sorts High before Medium before Low" + "AC1: within same confidence, ascending Δdays".
- AC2: PASS — `SuggestedTransfersPanel` reuses the same `onLink` handler (`handleLinkSuggestedPair`) for alternates; F04's `onLinked` calls `forgetPair + requestRecompute`. F03's `setCandidates` auto-clears `focusedPairKey` when the focused pair drops; covered by "setCandidates clears focusedPairKey when the focused pair vanishes" test.
- AC3: PASS — `toggleFocusedPair(pairKey)` flips between two keys: clicking `[Pick other]` on a different row sets a new focus, naturally closing the previous expansion. Covered by "setFocusedPair / toggleFocusedPair manage the focused key".
- AC4: PASS — `tests/unit/state/transferSuggestionsStore.test.ts` "AC4: returns empty when the focused pair is the only candidate that touches its txns"; UI renders `ALTERNATES_EMPTY_HINT` ("No other candidates for this transaction.") — verbatim test in `suggestedTransfersAlternatesOrder.test.ts`.
- AC5: PASS (architectural) — `selectAlternates` is consumed via `useShallow`; `AlternateRow` is memoised; focus state lives in F03's store, isolated from `financeFilterStore` / dashboard snapshot.
- AC6: PASS — `focusedPairKey` lives in the F03 Zustand slice (no `persist` middleware); `JimSettings.ui` does not carry the focused key; closing FinanceView → plugin unmount → store hydration on reopen restores the DEFAULT (`null`).

## Scope coverage
- New component `SuggestedTransfersAlternates.tsx`: PASS.
- `alternates(focusedPair, candidates)` selector: PASS — `selectAlternates` in the store.
- One-at-a-time expansion: PASS — single `focusedPairKey` field, `toggleFocusedPair` toggles.
- Per-alternate `[Link this]` calling F04 then collapsing: PASS — handler from F05 + auto-clear logic.
- Visual sub-card styling with Obsidian CSS vars + Tailwind: PASS — `jim-suggested-alternate-*` classes; tokens come from existing `.jim-root` scope.
- Empty-state hint: PASS — `ALTERNATES_EMPTY_HINT` rendered when alternates is empty.

## Out-of-scope audit
- Multi-leg detection: CLEAN.
- Bulk-link of alternates: CLEAN.
- Modal-style picker: CLEAN — expansion is inline.

## QA aggregate
Verdict: PASS — typecheck PASS, lint PASS, tests PASS (750/750), build PASS.

## Integration notes
- Integration gate: PASS — `SuggestedTransfersAlternates.tsx`, `AlternateRow.tsx` are reachable from `main.ts → JimPlugin.onload → FinanceView → FinanceViewBody → TransfersSection → SuggestedTransfersPanel → SuggestedTransfersAlternates`. The store's `setFocusedPair`/`toggleFocusedPair`/`selectAlternates` are referenced from `SuggestedTransfersPanel.tsx` and `SuggestedTransfersAlternates.tsx`.
- Stub-body gate: PASS — every callback ships a functional body.
- Storybook coverage gate: PASS — every new UI component file ships a sibling `*.stories.tsx`:
  - `AlternateRow.tsx` ↔ `AlternateRow.stories.tsx` (4 variants).
  - `SuggestedTransfersAlternates.tsx` ↔ `SuggestedTransfersAlternates.stories.tsx` (7 variants).
  Project stylesheet `src/styles.css` already imported by `.storybook/preview.tsx`.

## Verdict: PASS
