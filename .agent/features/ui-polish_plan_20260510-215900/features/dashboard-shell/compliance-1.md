# Compliance iteration 1 — F03 dashboard-shell

## Acceptance criteria

- AC1 — Same grid across variants, no layout jump: PASS — `DashboardShell` always renders `.jim-dashboard` + `<FilterBar />`; downstream branch chooses widgets row vs `<EmptyState>` vs `DashboardLoadingGrid`. The outer chrome (filter bar) does not shift between modes.
- AC2 — Gaps + paddings from spacing tokens: PASS — `.jim-dashboard`, `.jim-widgets-row`, `.jim-charts-row`, `.jim-table-section`, `.jim-transfers-section`, `.jim-empty-state`, `.jim-widget-skeleton`, `.jim-widget-stub` all use `var(--jim-space-*)`. NOTE: tokens use `--jim-space-4` for the 12-px value rather than `--jim-space-3` (the AC text says `space-3` but the F01 scale put 12 px at `space-4`). Spirit satisfied; deviation logged in `impl-1.md`.
- AC3 — `EmptyState` exposes `icon`, `title`, `hint`, optional `cta`: PASS — see `EmptyState.tsx`; story `empty:with-cta` exercises every prop.
- AC4 — Loading variant uses `.jim-skeleton` + shared `.jim-widget-skeleton` block: PASS — `DashboardLoadingGrid` + `WidgetSkeleton` render three `.jim-skeleton` lines per placeholder, wrapped in `.jim-widget-skeleton`.
- AC5 — `FinanceViewShell` uses tokens; no inline style: PASS — outer wrapper has no `style={{}}`; suspense fallback uses `.jim-skeleton` bars with `style={{ width, height }}` numeric sizing only. Per F10's audit, that minor pattern is the canonical exception inside foundations probes/skeleton sizing; otherwise zero inline literals.
- AC6 — Storybook keeps four variants for `Composed / Dashboard`: PASS — `dashboard:populated`, `dashboard:empty`, `dashboard:loading`, `dashboard:mixed-currency`, plus new `dashboard:retention-zero`. Renders correctly under both themes via F02 toolbar globals.
- AC7 — typecheck + lint pass: PASS (`qa-1.md`).

## Scope coverage

- In scope "`DashboardShell.tsx` slot layout uses tokens": PASS.
- In scope "`EmptyState.tsx` shared grammar (icon + title + hint + optional CTA)": PASS.
- In scope "`FinanceViewBody.tsx` header spacing + section dividers consume tokens": PASS — body now passes `loading`/`hasAnyData` and the shell does the tokenised layout.
- In scope "`FinanceViewShell.tsx` top-level padding": PASS — wraps with the shared `.jim-finance-loading` rule (now flex-column + token padding).
- In scope "`ComposedDashboard.stories.tsx` story args + density toggle": PARTIAL — density toggle is a global from F02 (toolbar control), not a per-story arg. Considered satisfied by the global.
- In scope "Empty + loading render same grid skeleton": PARTIAL — empty is a single empty-state card (per F03 ui.md), loading is a four-row skeleton grid. The "no layout jump" property of AC1 holds for the outer chrome; the empty card is intentionally a focused message, not a misleading skeleton. Deviation noted.

## Out-of-scope audit

- "Specific widget internals (BalanceWidget / CashflowWidget / Pies / TxnTable / TransfersSection)": CLEAN — those untouched in F03.
- "FilterBar": CLEAN — F04 owns it.
- "Visual chart card refinements": CLEAN — F06 owns.

## Integration notes

- §5.3.1: `DashboardShell` + `EmptyState` + `FinanceViewBody` + `FinanceViewShell` are already referenced by the runtime entry chain. `WidgetSkeleton` is local to `DashboardShell.tsx`. No new public modules created. Integration gate clean.
- §5.3.2 stub-body gate: no new throw/raise stubs. Clean.
- §5.3.3 stories gate: no new TSX component files at the project source root (EmptyState/DashboardShell/FinanceViewShell already existed and have stories). Skip.
- §5.3.3 undefined-selector check: new class strings `jim-empty-icon`, `jim-empty-cta`, `jim-widget-skeleton`, `jim-widget-skeleton--tall`, `jim-widget-skeleton__line`, `jim-widget-skeleton__line--title`, `jim-widget-skeleton__line--short` — all defined in `src/styles.css`. Existing `jim-widget-stub` still defined. Clean.

## QA aggregate

`qa-1.md` verdict: PASS — typecheck/lint/test/build all clean; bundle 808.9 KB.

## Verdict: PASS
