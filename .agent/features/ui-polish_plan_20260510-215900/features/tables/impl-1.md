# Impl iteration 1 — F07 tables

## Summary

`TxnTable` and `TransfersSection` now consume a shared `.jim-table` base class; specifics live on `.jim-txn-table` / `.jim-transfers-table` / `.jim-fx-table` modifiers (FX inspector picks this up automatically in F09). Header cells carry `aria-sort` reflecting the active sort direction; clickable rows are keyboard-focusable (`tabIndex=0`, Enter/Space activate); action buttons cluster in `.jim-action-cluster`. New `.jim-table-overflow` wrapper paints fading gradient edges to signal horizontal scroll. Density modifier `.jim-density-compact .jim-table {th,td}` shrinks vertical padding when F02's density global is active. Filtered-empty TxnTable renders the F03 `EmptyState` primitive.

## Files touched

- `src/ui/widgets/TxnTable.tsx` — `aria-sort`, focusable rows with keyboard activation, `.jim-action-cluster` wrap, EmptyState integration, right-aligned header for numeric columns (`.jim-th--right`), screen-reader-only label for actions column.
- `src/ui/widgets/TransfersSection.tsx` — `aria-sort` headers via shared header-props helper, keyboard activation for paired rows only.
- `src/styles.css` — `.jim-table` base block, `.jim-table-overflow` with gradient edges, `.jim-action-cluster`, `.jim-sr-only`, `.jim-th--right`, density modifier rule.
- `src/ui/widgets/TxnTable.stories.tsx` — 9 stories.
- `src/ui/widgets/TransfersSection.stories.tsx` — 6 stories.

## Tests added or updated

- None — sort logic unchanged; `txnTableSort.test.ts` still covers it.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Overflow gradient is always-on at the right edge (opacity 0.7) and softens on hover, rather than reacting to actual scroll position. Reason: avoiding a `useResizeObserver`/scroll listener keeps the implementation pure-CSS. Acceptable per F07 AC5 ("approximation acceptable").

## Assumptions

- `.jim-density-compact` will only be set on the decorator wrapper (F02) — the density rules use descendant selectors so they only fire under that ancestor.
- Sort header keyboard activation via Enter/Space matches the `role="button"` semantic.

## Open questions

- Whether the per-row keyboard focus ring (F01 `:focus-visible`) collides visually with sticky headers. Visual inspection only; deferred to reviewer.
