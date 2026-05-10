# Impl iteration 1 — F04 filter-bar

## Summary

Polished `FilterBar`: action hierarchy via class variants (Import CSV = primary, Clear = secondary/tertiary depending on `hasActiveFilters`), main-currency rendered as a passive `.jim-badge`, all controls labelled and `aria-pressed` set on category chips, `disabled` prop wired to all controls. `.jim-filter-bar` + `.jim-filter-row` + chips now consume F01 spacing tokens; mobile/sidebar wrap rule below 360 px stacks the row vertically. Stories expanded to 7 variants (`idle`, `few-active`, `many-active`, `disabled`, `no-options`, `sidebar-viewport`, `wide-viewport`).

## Files touched

- `src/ui/dashboard/FilterBar.tsx` — `useShallow` selector, `hasActiveFilters`, primary/secondary/tertiary class wiring, `disabled` prop, `aria-pressed` on chips, badge presentation for main currency, `<div className="jim-filter-actions">` wrapper.
- `src/styles.css` — token migration on `.jim-filter-bar`, `.jim-filter-row`, chips, main-currency badge variant; `.jim-filter-field--inline`; `.jim-filter-actions` flex wrapper; chip `:disabled`; sidebar wrap rule at `< 360 px`.
- `src/ui/dashboard/FilterBar.stories.tsx` — decorator seeds `useFinanceFilterStore` per story parameters; 7 stories covering all State-machine permutations.

## Tests added or updated

- None — pure UI/UX polish. Filter logic unchanged; existing store + reducer tests still cover behaviour.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- "Search input addition" remains out of scope (per feature.md `### Out of scope`).
- The `disabled` prop is new; feature.md only mentions the disabled state in passing in the state machine. Added because loading parents need a way to freeze controls.

## Assumptions

- `useShallow` from `zustand/react/shallow` is preferred for the multi-field read; matches the project's existing `FinanceViewBody` pattern.
- Adding `aria-pressed` to category chip buttons is harmless; chips are still `<button>` rather than checkboxes.

## Open questions

- Whether to disable Clear when nothing is active (currently done via `!hasActiveFilters`). Compliance with AC4 keeps it visible but inert with tertiary variant.
