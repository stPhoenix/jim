# F06 — Pick-other alternates panel

## Purpose

Handle the ambiguous case where the heuristic returns multiple candidate pairs sharing a common txn (e.g. one outflow matches two plausible inflows). Clicking `[Pick other]` on a focused pair expands an inline list of every other candidate pair that shares one txn with it, ranked by confidence then Δdays; linking from this list calls F04 and collapses the panel. Backs [FR-TS-16](../../context.md#ui).

## Scope

In scope:

- New component `src/ui/widgets/SuggestedTransfersAlternates.tsx` rendered inline beneath the focused row inside the F05 panel.
- Selector function (lives in F03's store or a derivable hook) returning `alternates(focusedPair, candidates) → CandidatePair[]` — every pair that shares either `focusedPair.a.id` or `focusedPair.b.id` (excluding the focused pair itself), sorted by confidence (`High` → `Medium` → `Low`) then ascending Δdays.
- One-at-a-time expansion: only one alternates panel open at any moment. Clicking `[Pick other]` on another row collapses the previous expansion. Reusing F03 store state for the focused-pair key.
- Each alternate row exposes a `[Link this]` button. Clicking calls F04's `linkTransferPair` for that alternate pair → on commit, F03 `recompute()` runs, F05 selector returns a new candidate list, the focused row and all alternates referencing the linked outflow disappear, and the expansion collapses.
- Visual styling matches the parent row (Obsidian CSS vars, scoped Tailwind) but is rendered as a sub-card to convey "drill-down".
- Empty-state when no alternates exist (only the focused pair references each txn): show muted hint `"No other candidates for this transaction."`.

Out of scope:

- Multi-leg detection (out of SRS scope entirely).
- Bulk-link of alternates (out of SRS scope).
- Modal-style picker — must stay inline per [FR-TS-16](../../context.md#ui).

## Acceptance criteria

1. Given a focused pair `(a, b)` and two other candidate pairs `(a, c)` and `(d, b)` in the store, clicking `[Pick other]` on `(a, b)` expands a panel listing `(a, c)` and `(d, b)` in confidence-then-Δdays order. Traces to [FR-TS-16](../../context.md#ui).
2. Clicking `[Link this]` on `(a, c)` calls [F04 linkTransferPair](../link-transfer-pair/feature.md), the alternates panel collapses, and on next render `(a, b)` and `(a, c)` and any other pair referencing `a` are removed from the visible candidate list (because `a.transfer_id` is now set). Traces to [FR-TS-16](../../context.md#ui), [FR-TS-09](../../context.md#linking) (via F04).
3. Clicking `[Pick other]` on a second row while another expansion is open collapses the first and opens the second (one-at-a-time invariant). Traces to [FR-TS-16](../../context.md#ui).
4. When the focused pair has no alternates, the expansion shows the empty hint and no list items. Traces to [FR-TS-16](../../context.md#ui).
5. Alternates rendering does not trigger re-render of unrelated dashboard widgets (BalanceWidget, Pies, etc.) — verified by render-count instrumentation. Traces to [FR-TS-18](../../context.md#ui).
6. Closing FinanceView while an expansion is open does not persist the expanded-pair key (it is transient UI state, not a preference). Confirmed by inspecting `uiPrefsStore` and `loadData`.

## Dependencies

- Depends on [F05 suggested-transfers-panel](../suggested-transfers-panel/feature.md) (host component, focused-row plumbing).
- Reuses [F03 suggestion-store](../suggestion-store/feature.md) for the candidate list and (optionally) a transient `focusedPairKey` field.
- Reuses [F04 link-transfer-pair](../link-transfer-pair/feature.md) for the link mutation.
- Context anchors:
  - [UI](../../context.md#ui) — FR-TS-16, FR-TS-18.

## Implementation notes

- Component placement (sibling to `SuggestedTransfersPanel.tsx`) per [project-structure.md › src/ui](../../../../standards/project-structure.md).
- Narrow selector for alternates list per [code-style.md › Zustand](../../../../standards/code-style.md).
- Memoised pure derivation `alternates(focusedPair, candidates)` lives next to the store factory or in [src/transfers](../../../../../src/transfers/) as a pure helper (no IO) — choose colocation that minimises imports, per [best-practices.md › Core Principles](../../../../standards/best-practices.md) (single responsibility).
- Inline expansion (not modal) per [code-style.md › React 18](../../../../standards/code-style.md) (modals reserved for forms; this is an inline drill-down).
- Reuse `ConfidenceBadge` from F05 — no duplication per [best-practices.md › Core Principles](../../../../standards/best-practices.md) (DRY).

## Open questions

- Should "one-at-a-time" be enforced via store state (a single `focusedPairKey` field) or local React state per row? Recommend store state for testability + cleanup on `recompute()`.
- Should the alternates panel highlight which txn is the "shared" one (e.g. underline the outflow when alternates all reference the same outflow)? Useful UX but not required by SRS; leave as a polish task.
- If `focusedPair` itself is removed from `candidates` (e.g. linked elsewhere or txn deleted), the expansion should auto-collapse. Confirm in implementation that `recompute()` clears `focusedPairKey` if it no longer appears in candidates.
