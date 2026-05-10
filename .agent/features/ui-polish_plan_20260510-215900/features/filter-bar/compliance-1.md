# Compliance iteration 1 — F04 filter-bar

## Acceptance criteria

- AC1 — Every control has a label: PASS — `<label className="jim-filter-field">` wraps every input/select; checkbox + `<span>` text label; clear/import buttons carry `aria-label`/text; main-currency badge `aria-label`.
- AC2 — `.jim-chip` has five visual states: PASS — F01 base + hover + focus-visible (F01) + `.jim-chip-active` + new `:disabled` rule.
- AC3 — Wraps below 360 px: PASS — `@media (max-width: 360px)` stacks controls.
- AC4 — Import = primary, Clear = secondary/tertiary: PASS — class wiring driven by `hasActiveFilters`.
- AC5 — Main currency is `.jim-badge` with `aria-label`: PASS — `.jim-main-currency.jim-badge` token-styled.
- AC6 — Story file ships ≥ 5 variants: PASS — 7 stories.

## Scope coverage

- In scope "Labels via `<label>`": PASS.
- In scope "Action button variants": PASS.
- In scope "Main currency as passive badge": PASS.
- In scope "Chip states from F01 tokens": PASS.
- In scope "Wrap at sidebar widths": PASS.
- In scope "Stories for the 7 variants": PASS.

## Out-of-scope audit

- "Filter logic / Zustand store changes": CLEAN.
- "Search input addition": CLEAN.
- "Date-range picker behaviour": CLEAN.

## Integration notes

- §5.3.1: `FilterBar` already referenced from `DashboardShell`. Clean.
- §5.3.2: no new stubs. Clean.
- §5.3.3 stories gate: `FilterBar.tsx` already had a story; updated. Clean.
- §5.3.3 undefined-selector check: `jim-filter-field--inline`, `jim-filter-actions`, `jim-main-currency.jim-badge` — all defined.

## QA aggregate

PASS — all four gates clean.

## Verdict: PASS
