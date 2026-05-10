# F04 — FilterBar polish

## Purpose

Make the FilterBar legible and usable across sidebar widths and theme variants. See [context.md#fr-05](../../context.md). Today `.jim-filter-bar` works but chip states (active vs hover vs disabled), label affordance, action prominence, and currency-badge styling are mostly accidental. F04 normalizes those, while keeping the underlying Zustand filter actions and props untouched.

## Scope

In scope:

- `src/ui/dashboard/FilterBar.tsx` — labels associated to inputs via `<label for>` (or wrapper labels), action button variants (`.jim-primary` for `Import CSV`, `.jim-tertiary` for `Clear filters` when there are no active filters and `.jim-secondary` when there are), main-currency presentation as a passive `.jim-badge` (no button affordance).
- `src/styles.css` — chip states (idle / hover / focus / active / disabled), `.jim-filter-bar` wrap behaviour at < 360 px, consistent gap using `--jim-space-2`.
- `src/ui/dashboard/FilterBar.stories.tsx` — variants for empty / a few filters active / many filters active / sidebar viewport / wide viewport / disabled (loading data).

Out of scope:

- Filter logic, Zustand store changes, new filter dimensions.
- Search input addition.
- Date-range picker behaviour.

## Acceptance criteria

1. Every form control inside `.jim-filter-bar` has a visible label (text or `aria-label`); reviewer can Tab through and a screen reader would announce each. — covers FR-05.
2. `.jim-chip` has five visually distinct states (idle, hover, focus-visible, active, disabled) using F01 tokens. — covers FR-05.
3. `.jim-filter-bar` wraps to multi-row layout at viewport width `< 360 px` (sidebar mode) without horizontal scroll. — covers FR-05.
4. `Import CSV` renders as `.jim-primary`; `Clear filters` renders as `.jim-secondary` when filters are active, `.jim-tertiary` (or hidden) when none are. — covers FR-05.
5. Main-currency indicator is a non-interactive `.jim-badge` element with `aria-label="Main currency: <code>"`. — covers FR-05.
6. `FilterBar.stories.tsx` ships ≥ 5 variants covering the State-machine states. — covers FR-05.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- Anchors: [context.md#fr-05](../../context.md).

## Implementation notes

- Form control + accessibility pattern conventions: [code-style.md § React 18](../../../../standards/code-style.md).
- Component location and store boundary: [project-structure.md `src/ui/dashboard/`](../../../../standards/project-structure.md) + [code-style.md § Zustand](../../../../standards/code-style.md).
- KISS rule — do not introduce a chip primitive component; class-based variants on a `<button>` suffice: [best-practices.md § Core Principles — KISS](../../../../standards/best-practices.md).

## Open questions

- Whether to surface an inline "active filters: 3" counter near `Clear filters`. Resolution: defer; reviewer can count chips.
- Whether to allow keyboard chip removal via Backspace. Resolution: defer; Click + Enter sufficient for v1 polish.
