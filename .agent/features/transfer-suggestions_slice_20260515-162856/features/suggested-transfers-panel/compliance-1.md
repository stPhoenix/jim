# Compliance iteration 1 — F05 suggested-transfers-panel

## Acceptance criteria
- AC1: PASS — `tests/unit/widgets/suggestedTransfersPanelOrder.test.ts` confirms the High→Medium→Low + date + magnitude sort; `ConfidenceBadge.tsx` carries the prescribed CSS-var colour tokens; row layout in `SuggestedTransferRow.tsx`.
- AC2: PASS — `SuggestedTransfersPanel` returns `null` when `windowDays <= 0`. Verified architecturally (early-return) and via `hidden-D0` Storybook variant.
- AC3: PASS — `SUGGESTED_TRANSFERS_EMPTY_HINT` constant matches FR-TS-17 verbatim; tested in `suggestedTransfersPanelOrder.test.ts`; rendered via `expanded-empty-D5` story.
- AC4: PASS — `FinanceViewBody.tsx::handleLinkSuggestedPair` invokes `linkTransferPair` with a real `Notice` callback and `onLinked → forgetPair + requestRecompute`. F04's own tests verify the underlying transactional write + Notice payload.
- AC5: PASS — Skip button calls `addSkip(pair.pairKey)` (wired in `SuggestedTransfersPanel.tsx`); the F03 store test "addSkip keeps skipped pair in candidates so future recomputes can refresh" + the absence of `persist` middleware confirm AC5's reload behaviour.
- AC6: PASS — Chevron header invokes `toggleTransferSuggestionsCollapsed`; `uiPrefsStore` mutation triggers the persistor; `JimSettings.ui` carries the flag and `main.ts` persists it via `loadData/saveData`.
- AC7: PASS (with caveat) — Architectural: `React.memo` on the row, narrow Zustand selectors with `useShallow`, pure sort. `200-pair` Storybook variant exists for manual profiler measurement. Unit-level perf assertion deferred (see impl-1.md "Deviations").
- AC8: PASS (architectural) — Panel uses `useShallow(selectVisibleCandidates)`, `(s) => s.transferSuggestionWindowDays`, and `(s) => s.transferSuggestionsCollapsed` selectors; other widgets read from disjoint stores (`financeFilterStore`, dashboard snapshot) so they don't subscribe to suggestion-list churn.
- AC9: PASS — `SuggestedTransferRow.tsx` renders both `formatAmount(original_amount, original_currency)` and, when currencies differ, an italic `({formatAmount(amount_in_main, mainCurrency)} in main)`. Story `cross-currency-row` (row level) + `populated-cross-currency` (panel level) demonstrate.
- AC10: PASS — `[Pick other]` button wires through `onPickOther` prop; `FinanceViewBody` injects a no-op placeholder pending F06.

## Scope coverage
- New component `SuggestedTransfersPanel.tsx`: PASS — `src/ui/widgets/SuggestedTransfersPanel.tsx`.
- Modify `TransfersSection.tsx` to mount the new panel above existing tables: PASS — `suggestedTransfersSlot` prop + render slot.
- Visibility rules: PASS — `null` return on `D ≤ 0`, empty hint otherwise.
- Row content per FR-TS-13: PASS — `SuggestedTransferRow.tsx` shows date/account/description/original/main on both halves plus Δdays + badge + actions.
- Sort per FR-TS-14: PASS — exported `orderCandidates`.
- Collapse state via uiPrefsStore: PASS — new key `transferSuggestionsCollapsed`.
- Confidence badge colour tokens: PASS — `ConfidenceBadge.tsx`.
- Virtualised / paginated when > 100: DEVIATED — see impl-1.md; the 200-row story exists for manual perf check.
- `[Link]` calls F04: PASS — `linkTransferPair` invocation in `handleLinkSuggestedPair`.
- `[Skip]` calls F03 `addSkip`: PASS — wired inline in the panel.
- `[Pick other]` placeholder delegates to F06: PASS.

## Out-of-scope audit
- F06 alternates panel: CLEAN (no expansion UI added; just placeholder).
- Link action impl: CLEAN — uses F04, not duplicated.
- Store/recompute orchestration: CLEAN — uses F03, not extended.
- Settings field: CLEAN.

## QA aggregate
Verdict: PASS — typecheck PASS, lint PASS, tests PASS (738/738), build PASS.

## Integration notes
- Integration gate: PASS — `SuggestedTransfersPanel.tsx`, `SuggestedTransferRow.tsx`, `ConfidenceBadge.tsx` are reachable from `main.ts → JimPlugin.onload → FinanceView → FinanceViewBody → TransfersSection → SuggestedTransfersPanel`.
- Stub-body gate: PASS — `onPickOther` placeholder is an empty arrow function at the call site (in `FinanceViewBody.tsx`), not a `throw new Error('not yet wired')` stub. The panel itself dispatches normally; the no-op placeholder is the documented F06 hand-off point.
- Storybook coverage gate: PASS — every new UI component file ships a sibling `*.stories.tsx`:
  - `ConfidenceBadge.tsx` ↔ `ConfidenceBadge.stories.tsx` (3 variants).
  - `SuggestedTransferRow.tsx` ↔ `SuggestedTransferRow.stories.tsx` (6 variants).
  - `SuggestedTransfersPanel.tsx` ↔ `SuggestedTransfersPanel.stories.tsx` (9 variants).
  Project stylesheet `src/styles.css` already imported by `.storybook/preview.tsx`.

## Verdict: PASS
