# F03 — Dashboard shell & composition polish

## Purpose

Make the FinanceView dashboard read as a coherent, well-paced hierarchy across populated / empty / loading / mixed-currency states. See [context.md#fr-04](../../context.md) and [context.md#fr-13](../../context.md). Today `DashboardShell` renders a 2-column widgets row + charts row + table + transfers, but its grid breakpoints, gap, and section dividers are unscoped, and `EmptyState` plus the loading variant have inconsistent placeholders that make the layout jump. F03 applies the F01 tokens, gives the shell a stable grid skeleton across states, and aligns `EmptyState` + `FinanceViewShell` styling with the new grammar.

## Scope

In scope:

- `src/ui/dashboard/DashboardShell.tsx` — slot layout uses `--jim-space-*` and `--jim-radius-*` tokens; grid breakpoints documented inline (Tailwind utilities scoped under `.jim-root` allowed).
- `src/ui/dashboard/EmptyState.tsx` — uses shared `.jim-empty-state` grammar from F01 (icon + title + hint + optional CTA).
- `src/ui/dashboard/FinanceViewBody.tsx` — header spacing + section dividers consume tokens.
- `src/ui/FinanceViewShell.tsx` — top-level padding + ribbon-button position consume tokens.
- `src/ui/ComposedDashboard.stories.tsx` — fixture stays as-is; story args gain a `density` toggle (off if F02 has shipped the global; otherwise per-story arg).
- Empty + loading variants now render the same grid skeleton (placeholders in slots) — no layout jump between states.

Out of scope:

- Specific widget internals (`BalanceWidget`, `CashflowWidget`, `Pies`, `TxnTable`, `TransfersSection`) — handled in F05..F07.
- FilterBar — handled in F04.
- Visual chart card refinements (chart-card shell stays in F06).

## Acceptance criteria

1. `DashboardShell` renders the same grid (filter bar / KPI row / charts row / table / transfers) for every variant; `pnpm storybook` review of `Composed / Dashboard` shows no layout jump when switching `mode` arg. — covers FR-04.
2. Gap between sections uses `var(--jim-space-3)` (12 px); inner card padding uses `var(--jim-space-3)`; outer dashboard padding uses `var(--jim-space-3)`; all enforced via existing `.jim-dashboard` / `.jim-widget-slot` / `.jim-charts-row` classes. — covers FR-04.
3. `EmptyState` exposes `icon`, `title`, `hint`, optional `cta` props; renders via `.jim-empty-state` + tokens; replaces the bare `<div className="jim-finance-empty">` strings currently scattered through widget code. — covers FR-13.
4. Loading variant uses the new `.jim-skeleton` utility (F01) inside each widget slot — `BalanceWidget` already supports `loading` prop; placeholders for cashflow / pies / table slots use a single shared `.jim-widget-skeleton` block. — covers FR-13.
5. `FinanceViewShell` top-level wrapper uses `--jim-space-3` padding and the F01 tokens; no inline `style={{}}`. — covers FR-04, FR-14 (anticipates F10).
6. Storybook `Composed / Dashboard` story keeps its four variants (populated / empty / loading / mixed-currency) and renders correctly under both dark and light theme globals from F02. — covers FR-04.
7. `pnpm typecheck && pnpm lint` pass. — covers FR-04.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md) — tokens, focus, skeleton.
- [F02 storybook-scaffolding](../storybook-scaffolding/feature.md) (soft dep) — theme toggle needed for reviewer verification.
- Anchors: [context.md#fr-04](../../context.md), [context.md#fr-13](../../context.md).

## Implementation notes

- Component layer + slot pattern (consumer passes children via named slots): [code-style.md § React 18](../../../../standards/code-style.md).
- Where dashboard composition lives: [project-structure.md `src/ui/dashboard/`](../../../../standards/project-structure.md).
- Zustand selectors stay narrow inside the shell when reading filter store state — see [code-style.md § Zustand](../../../../standards/code-style.md).
- Empty-state UX grammar reuses tokens defined in F01; do not redefine: [./../design-tokens/feature.md](../design-tokens/feature.md).

## Open questions

- Whether to introduce a Tailwind `@apply` block for the dashboard grid instead of raw CSS. Resolution: stay with raw CSS in `styles.css` to keep the cascade inspectable; revisit if rules duplicate across F03+F04.
- Whether `EmptyState` should accept a Lucide icon as a React node or a string name. Resolution: React node prop, consumer imports the icon — matches existing pattern, no central icon registry needed.
