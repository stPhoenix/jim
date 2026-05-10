# F07 — TxnTable + TransfersSection polish

## Purpose

Establish a shared `.jim-table` base and lift the data tables to professional density. See [context.md#fr-08](../../context.md). Today `TxnTable`, `TransfersSection`, and (later, F09) `FxInspectorPanel` share most table CSS but differ in details (hover, badges, sort, action cluster). F07 normalizes that surface.

## Scope

In scope:

- `src/styles.css` — refactor `.jim-txn-table`, `.jim-transfers-table`, `.jim-fx-table` rules into a single `.jim-table` base + specific modifiers. Add `.jim-table--compact` density modifier (works in tandem with F02's density global).
- Sticky header tokens + `.jim-table-overflow` shadow gradient at horizontal overflow edges.
- `src/ui/widgets/TxnTable.tsx` — sort affordance (arrow + aria-sort), action cluster (`.jim-action-cluster`), soft-deleted row uses tokenized opacity, badge column consistency.
- `src/ui/widgets/TransfersSection.tsx` — header alignment, status badge column, invalid-reasons grouping.
- Hover on `.jim-tr` uses `--background-modifier-hover` (already correct) but adds a 80 ms `--jim-duration-fast` transition.
- Keyboard: `.jim-tr` becomes focusable (`tabIndex=0`), Enter triggers row click.

Out of scope:

- Virtualization / windowing.
- New columns or data dimensions.
- Drag-to-reorder, column resizing.

## Acceptance criteria

1. `.jim-table` base class consolidates header, cell, and row rules; `.jim-txn-table`, `.jim-transfers-table`, `.jim-fx-table` only add specifics; no duplicate selectors. — covers FR-08.
2. Density modifier `.jim-table--compact` reduces vertical padding by ~30% (e.g. 6px → 4px) and applies when ancestor has `.jim-density-compact` (F02 global) — implemented via CSS descendant selector. — covers FR-08.
3. `.jim-tr` has `tabIndex=0`, Enter triggers `onRowClick`, focus ring visible via F01 rule. — covers FR-08, FR-02.
4. Sort header (`.jim-th[role='button']`) shows arrow + `aria-sort` attribute matching state. — covers FR-08.
5. Horizontal scroll: `.jim-table-overflow` has left/right gradient pseudo-elements (`::before`, `::after`) that fade in only when content overflows. Approximation acceptable — use CSS `mask` or simple gradient overlay tied to a class toggled by `useResizeObserver`-equivalent (or, simpler, always-on gradient that vanishes when scroll position is at edge via `:not(:hover)` is acceptable). Reviewer judges visually. — covers FR-08.
6. Soft-deleted row: `.jim-deleted` uses `opacity: var(--jim-opacity-faint)` (new token; add to F01 if not present, or define inline here as a follow-up to F01 — track in remediation if needed). — covers FR-08.
7. Action cluster: `.jim-action-cluster` wraps row-level actions (`Restore`, `Retry FX`) with `gap: var(--jim-space-1)`. Buttons inside use `.jim-action-btn`. — covers FR-08.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- Anchors: [context.md#fr-08](../../context.md).

## Implementation notes

- Component placement + adapter boundary: [project-structure.md `src/ui/widgets/`](../../../../standards/project-structure.md).
- Keyboard semantics for clickable rows: [code-style.md § React 18](../../../../standards/code-style.md).
- Memoization for large row arrays: see Recharts row in [code-style.md](../../../../standards/code-style.md) (analogous pattern).
- Sticky header inside a flex parent (`.jim-finance-root`): rely on existing `position: sticky; top: 0` — already in CSS.

## Open questions

- Whether to add a "no results" inline state under the table for filter-active-but-empty. Resolution: yes — reuse `EmptyState` primitive from F03 with `hint="Adjust or clear filters"` and skip the icon.
- Whether to expose density per-table-instance prop. Resolution: rely on F02 global; per-instance prop is YAGNI for polish.
