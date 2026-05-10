# F09 — Side-panel polish (Account mgmt, FX inspector)

## Purpose

Apply a shared `.jim-panel-section` shell to `AccountMgmtPanel` and `FxInspectorPanel`, and reuse the `.jim-table` base from F07. See [context.md#fr-10](../../context.md). Today these two panels each invent their own header / list / table styling.

## Scope

In scope:

- `.jim-panel-section` block in `src/styles.css`: header (title + actions), content area, footer divider.
- `src/ui/modals/AccountMgmtPanel.tsx` — wraps each top-level group in `.jim-panel-section`; account list rows use clearer archived state (opacity 0.55 + tokenized strike-through accent on name).
- Opening-balance ledger renders as a `.jim-table` mini-table with proper headers `Currency | Amount | Date | Actions`.
- `src/ui/modals/FxInspectorPanel.tsx` — filters row + lookup row use `.jim-panel-section` header; results table uses `.jim-table` + `.jim-fx-table` modifier; lookup-result card uses `.jim-card` (new small primitive) with date / rate / source line.
- Account color picker stays as native color input but its swatch gets `--jim-radius-sm` and focus ring from F01.

Out of scope:

- New account fields (no notes, no tags).
- FX provider switching UI.
- Real-time FX lookup behaviour changes.

## Acceptance criteria

1. `.jim-panel-section` rule defined and consumed by both panels; visual reviewer sees same header rhythm in both. — covers FR-10.
2. Account row archived state uses `opacity: var(--jim-opacity-faint)` and adds an `Archived` badge (reused from `.jim-badge`). — covers FR-10.
3. Opening-balance ledger renders as `<table class="jim-table jim-ob-table">` with explicit headers; current `.jim-ob-row` grid is replaced. — covers FR-10.
4. FX lookup result card renders a single `.jim-card` with three lines: date (heading), `1 USD = 0.92 EUR` (body), `Source: Frankfurter • fetched 2026-05-08` (footnote). — covers FR-10.
5. FX results table uses the F07 `.jim-table` base, so density and overflow behaviour come for free. — covers FR-10, FR-08.
6. Reviewer check: `pnpm storybook` shows `Modals / Account management` and `Modals / FX inspector` rendering correctly under dark + light themes. — covers FR-10, NFR-03.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- [F07 tables](../tables/feature.md) — table base.
- Anchors: [context.md#fr-10](../../context.md).

## Implementation notes

- Component location: [project-structure.md `src/ui/modals/`](../../../../standards/project-structure.md).
- FX provider abstraction stays as-is: [tech-stack.md § Data Layer — FX provider row](../../../../standards/tech-stack.md).
- Layer boundary — UI never imports `FxProvider` directly: [code-style.md § Imports & Module Boundaries](../../../../standards/code-style.md).

## Open questions

- Whether the archived state should fold rows into a collapsible "Archived (3)" section. Resolution: keep inline with opacity for polish v1; collapsible is a feature, not polish.
- Whether to surface a "preview" of the next-N FX rates for an unselected currency. Resolution: defer; not in scope.
