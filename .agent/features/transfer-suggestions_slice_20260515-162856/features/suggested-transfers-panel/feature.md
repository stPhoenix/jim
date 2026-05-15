# F05 — Suggested-transfers panel UI

## Purpose

Surface candidate pairs from F03 inside the dashboard's existing Transfers section as a collapsible subsection above the paired/orphan tables. Each row presents both halves with full detail, a confidence badge, a Δdays indicator, and the two per-pair actions `[Link]` (calls F04) and `[Skip]` (calls F03's `addSkip`). Renders the empty-state hint when `D > 0` and no candidates exist; hidden entirely when `D = 0`. Backs [FR-TS-12](../../context.md#ui), [FR-TS-13](../../context.md#ui), [FR-TS-14](../../context.md#ui), [FR-TS-15](../../context.md#ui), [FR-TS-17](../../context.md#ui), [NFR-TS-PERF-02](../../context.md#non-functional-requirements), and [NFR-TS-UX-01](../../context.md#non-functional-requirements).

## Scope

In scope:

- New component `src/ui/widgets/SuggestedTransfersPanel.tsx` (placed beside the existing `TransfersSection.tsx` per the established widget layout).
- Modify `src/ui/widgets/TransfersSection.tsx` to mount the new panel above the existing paired/orphan tables.
- Visibility rules: hidden when `D = 0` or `candidates.length === 0` and the subsection title hint flag is off; show muted hint when `D > 0` and `candidates.length === 0` per [FR-TS-17](../../context.md#ui).
- Row content per [FR-TS-13](../../context.md#ui): left side (outflow) — date, account, description, original amount + currency, amount in main; right side (inflow) — same; centre — Δdays, confidence badge, `[Link]`, `[Skip]`.
- Sort: confidence (`High` → `Medium` → `Low`) → ascending earlier-half date → ascending `amount_in_main` per [FR-TS-14](../../context.md#ui).
- Collapse / expand state persisted via existing [src/state/uiPrefsStore.ts](../../../../../src/state/uiPrefsStore.ts) under a new key `transferSuggestionsCollapsed: boolean` per [NFR-TS-UX-01](../../context.md#non-functional-requirements).
- Confidence badge colour tokens via Obsidian CSS vars: `High → var(--color-green)`, `Medium → var(--color-yellow)`, `Low → var(--text-muted)`.
- Virtualised row list if `candidates.length > 100` to keep [NFR-TS-PERF-02](../../context.md#non-functional-requirements) (≤ 100 ms for 200 pairs) — implementer may pick `react-window` only if already in the dep set; otherwise paginate.
- `[Link]` button calls [F04 `linkTransferPair`](../link-transfer-pair/feature.md).
- `[Skip]` button calls F03's `addSkip(pairKey)`.
- `[Pick other]` button placeholder that delegates to [F06 pick-other-alternates](../pick-other-alternates/feature.md).

Out of scope:

- The alternates expansion panel itself (owned by F06).
- The link action implementation (owned by F04).
- The store / recompute orchestration (owned by F03).
- The settings field (owned by F02).

## Acceptance criteria

1. With `D = 5` and three candidate pairs (one each of `High`, `Medium`, `Low`), the panel renders three rows in the prescribed order with the prescribed badge colours. Traces to [FR-TS-12](../../context.md#ui), [FR-TS-13](../../context.md#ui), [FR-TS-14](../../context.md#ui).
2. With `D = 0`, the subsection is not rendered at all (no header, no body). Traces to [FR-TS-12](../../context.md#ui).
3. With `D > 0` and zero candidates, the subsection header renders with the muted hint `"No transfer suggestions. Increase the suggestion window in settings if you expect more."`. Traces to [FR-TS-17](../../context.md#ui).
4. Clicking `[Link]` on a row invokes [F04 linkTransferPair](../link-transfer-pair/feature.md) and the row disappears on the next selector read; a `Notice` is shown (emitted by F04). Traces to [FR-TS-09](../../context.md#linking) via F04.
5. Clicking `[Skip]` on a row invokes F03's `addSkip(pairKey)` and the row disappears for the session. After plugin reload / FinanceView reopen, the same pair re-appears. Traces to [FR-TS-15](../../context.md#ui), [FR-TS-23](../../context.md#persistence--state).
6. Clicking the subsection chevron toggles collapsed / expanded; the new state persists to `uiPrefsStore` and survives plugin reload. Traces to [NFR-TS-UX-01](../../context.md#non-functional-requirements).
7. Rendering 200 candidate pairs completes initial mount in ≤ 100 ms (measured via React profiler in story or test harness). Traces to [NFR-TS-PERF-02](../../context.md#non-functional-requirements).
8. The panel does not cause other widgets (BalanceWidget, Pies, CashflowWidget, TxnTable) to re-render when the candidate list changes — verified by render-count instrumentation in story. Traces to [FR-TS-18](../../context.md#ui) (store boundary discipline).
9. Cross-currency rows show both `original_amount + currency` and `amount_in_main` per row half, with the difference visible even when currencies differ. Traces to [FR-TS-13](../../context.md#ui).
10. `[Pick other]` is wired to F06's expand handler (no-op stub acceptable in this slice; full behaviour shipped by F06).

## Dependencies

- Depends on:
  - [F03 suggestion-store](../suggestion-store/feature.md) — reads `candidates` + sorted/filtered selector; calls `addSkip`.
  - [F04 link-transfer-pair](../link-transfer-pair/feature.md) — invokes `linkTransferPair`.
- Existing widgets: [src/ui/widgets/TransfersSection.tsx](../../../../../src/ui/widgets/TransfersSection.tsx) is the host.
- UI prefs store: [src/state/uiPrefsStore.ts](../../../../../src/state/uiPrefsStore.ts) for collapsed-state persistence.
- Context anchors:
  - [UI](../../context.md#ui) — FR-TS-12, FR-TS-13, FR-TS-14, FR-TS-15, FR-TS-17, FR-TS-18.
  - [Non-functional requirements](../../context.md#non-functional-requirements) — NFR-TS-PERF-02, NFR-TS-UX-01.

## Implementation notes

- Component placement and `*.stories.tsx` colocation per [project-structure.md › src/ui](../../../../standards/project-structure.md).
- React hooks order, stable `key`, `useMemo` for sorted/filtered lists, narrow Zustand selectors with `useShallow`: [code-style.md › React 18](../../../../standards/code-style.md) and [code-style.md › Zustand](../../../../standards/code-style.md).
- Tailwind utilities scoped under `.jim-root`, Obsidian CSS vars for colour tokens, no hard-coded hexes: [code-style.md › Styling](../../../../standards/code-style.md).
- Account-name / currency formatting via [src/format](../../../../../src/format/) per [tech-stack.md › UI Layer](../../../../standards/tech-stack.md).
- Avoid Recharts here — this is a list, not a chart. (Recharts guidance still applies project-wide: [code-style.md › Recharts](../../../../standards/code-style.md).)
- Storybook fixtures pattern follows the existing `ComposedDashboard.stories.tsx` and [src/testing](../../../../../src/testing/) factories per [project-structure.md › src/testing](../../../../standards/project-structure.md).
- Logging at debug level only — no PII in committed render code: [code-style.md › Logging](../../../../standards/code-style.md).

## Open questions

- Should the badge colour tokens be moved into [src/charts](../../../../../src/charts/) palette module to centralise colour decisions, even though this is a non-chart widget? Recommend keeping inline CSS vars per badge — simpler, no cross-module coupling.
- For 200+ candidates, prefer virtualisation library or pagination? No virtualisation dep currently in the bundle; recommend simple pagination (e.g. "Show 100 more") to stay within bundle budget per [tech-stack.md › Bundle Budget](../../../../standards/tech-stack.md).
- Should the muted hint also include a clickable link to the settings tab? Defer — out of SRS scope but cheap to add later.
