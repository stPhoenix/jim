# Compliance iteration 1 — F07 tables

## Acceptance criteria

- AC1 — `.jim-table` base consolidates header/cell/row rules: PASS — base block in `src/styles.css`; specifics on per-table modifiers.
- AC2 — `.jim-table--compact` (via `.jim-density-compact` ancestor) reduces padding: PASS — descendant selector reduces vertical padding to `var(--jim-space-1)`.
- AC3 — `.jim-tr` keyboard-focusable + Enter activates onRowClick: PASS — TxnTable + TransfersSection set `tabIndex` and onKeyDown.
- AC4 — Sort header with arrow + `aria-sort`: PASS — both tables emit `aria-sort="ascending|descending|none"`.
- AC5 — Horizontal overflow shadow: PASS — `.jim-table-overflow::before/::after` gradient.
- AC6 — `.jim-deleted` uses `--jim-opacity-faint`: PASS (already shipped in F01).
- AC7 — `.jim-action-cluster`: PASS — wraps row actions.

## Scope coverage

- "Refactor table CSS into `.jim-table` + modifiers": PASS.
- "Sticky header tokens + overflow gradient": PASS.
- "Sort affordance, action cluster, soft-delete, badge consistency": PASS.
- "Hover transition `--jim-duration-fast`": PASS (set in F01 on `.jim-tr`).
- "Row keyboard focusable + Enter activation": PASS.

## Out-of-scope audit

- "Virtualization": CLEAN.
- "New columns / data dimensions": CLEAN.
- "Drag-to-reorder / column resize": CLEAN.

## Integration notes

- §5.3.1: TxnTable + TransfersSection referenced from `FinanceViewBody`. Clean.
- §5.3.2: no new stubs. Clean.
- §5.3.3 stories: existing files updated.
- §5.3.3 selectors: `jim-table`, `jim-table-overflow`, `jim-action-cluster`, `jim-sr-only`, `jim-th--right`, `jim-density-compact` (set by F02 decorator) — all defined.

## QA aggregate

PASS — all four gates clean; bundle 814.1 KB.

## Verdict: PASS
