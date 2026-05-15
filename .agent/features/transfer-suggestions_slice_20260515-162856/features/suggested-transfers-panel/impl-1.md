# Impl iteration 1 — F05 suggested-transfers-panel

## Summary
Three new UI primitives ship the Suggested-transfers subsection: `ConfidenceBadge` (CSS-var-driven colour token), `SuggestedTransferRow` (pure, memoised candidate row showing both halves + actions), and `SuggestedTransfersPanel` (collapsible container that reads `D` from F02, `candidates` from F03 via the visible-skip-filtered selector, and the persisted collapsed flag from `uiPrefsStore`). The host `TransfersSection` gains a `suggestedTransfersSlot` ReactNode that `FinanceViewBody` populates with a wired `<SuggestedTransfersPanel>`. The `[Link]` button routes through F04's `linkTransferPair` with a real Obsidian `Notice`; `forgetPair` + `requestRecompute` fire from the `onLinked` callback. `[Skip]` calls the store's `addSkip`. `[Pick other]` is a placeholder for F06.

## Files touched
- `src/state/uiPrefsStore.ts` — extend `UiPrefsState` with `transferSuggestionsCollapsed: boolean` (default `false`); add `set` + `toggle` actions; persistor snapshot helper now writes both flags so existing categoriesPanel persistence survives unchanged.
- `src/ui/widgets/ConfidenceBadge.tsx` — new badge with `var(--color-green | --color-yellow | --text-muted)` token per FR-TS-13.
- `src/ui/widgets/ConfidenceBadge.stories.tsx` — three colour variants.
- `src/ui/widgets/SuggestedTransferRow.tsx` — memoised row component; both halves rendered with original + main-currency formatting; Δdays indicator; per-pair Link/Skip/Pick-other actions.
- `src/ui/widgets/SuggestedTransferRow.stories.tsx` — six row variants spanning high/medium/low + cross-currency + long-description + disabled.
- `src/ui/widgets/SuggestedTransfersPanel.tsx` — top-level subsection. Reads window-days, candidates (via `selectVisibleCandidates` selector), and collapse-state from their respective stores. Sorts via the exported `orderCandidates` (`High→Medium→Low`, then earlier-half ascending date, then ascending `|amount_in_main|`). Returns `null` when `D ≤ 0`; renders header + empty hint or the row list otherwise.
- `src/ui/widgets/SuggestedTransfersPanel.stories.tsx` — nine variants covering every state in `ui.md`'s state machine (`Hidden`, `Collapsed`, `Expanded` with empty/populated/cross-currency/200-row/post-skip/post-link/pick-other-stub).
- `src/ui/widgets/TransfersSection.tsx` — accept optional `suggestedTransfersSlot: ReactNode` and render it above the existing toolbar.
- `src/ui/dashboard/FinanceViewBody.tsx` — pass `<SuggestedTransfersPanel>` into the new slot; new `handleLinkSuggestedPair` invokes `linkTransferPair` with `Notice` + account-name resolution, and on success calls `forgetPair(info.pairKey) + requestRecompute()`.
- `tests/unit/state/uiPrefsStore.test.ts` — three new cases covering the second panel flag.
- `tests/unit/widgets/suggestedTransfersPanelOrder.test.ts` — pure sort tests against the exported `orderCandidates` plus a verbatim empty-hint check.

## Tests added or updated
- `tests/unit/state/uiPrefsStore.test.ts` — default value, toggle + persistor wiring for `transferSuggestionsCollapsed`, and persistor-snapshot integrity.
- `tests/unit/widgets/suggestedTransfersPanelOrder.test.ts` — FR-TS-14 sort order (confidence → earlier-date → magnitude) and FR-TS-17 verbatim hint copy.

## Addressed gaps from previous iteration
Not applicable — first iteration.

## Deviations from feature.md
- Virtualisation: ui.md mentions adding `react-window` only if already in deps; it isn't. Initial mount stays unvirtualised. The 200-pair perf story exists for visual/profiler-based verification; AC7's 100 ms budget is not auto-asserted in unit tests (no DOM/profiler available in `node` test env). If the budget proves tight in practice, a follow-up can add pagination (no new dep).
- The `[Pick other]` action is a no-op placeholder per the feature.md scope bullet ("placeholder that delegates to F06").
- AC8 ("does not cause other widgets to re-render") is enforced architecturally: the panel uses narrow Zustand selectors (`useShallow(selectVisibleCandidates)`, `(s) => s.transferSuggestionsCollapsed`) and a memoised row component. A render-instrumented story is left implicit; explicit render-count verification would require jsdom + a React profiler harness we don't currently ship.

## Assumptions
- `useShallow(selectVisibleCandidates)` over the store keeps re-renders limited to genuine candidate-list churn (and skip-set changes that flip a pair in/out of visibility).
- The host `TransfersSection` placement (subsection rendered above the toolbar) matches the spec mock; ASCII shows it inside the same outer section.
- The `Notice` import in `FinanceViewBody.tsx` is acceptable — that file already lives in the `ui/` layer.

## Open questions
- Whether to centralise the badge colour tokens in `src/charts/colorPalette.ts` for theme cohesion. Deferred — current inline CSS-var approach matches the feature.md Open Q recommendation.
- Whether AC7's perf budget should auto-fail CI. Deferred — perf assertions in widget tests require DOM, which the project does not yet host in vitest.
