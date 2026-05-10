# Compliance iteration 1 — F05 balance-widget

## Acceptance criteria

- AC1 — Aggregate amount uses `--jim-font-2xl` weight 600: PASS — `.jim-balance-amount` (F01) defines exactly that.
- AC2 — Delta arrow + success/danger tokens: PASS — `TrendingUp`/`TrendingDown` from lucide, `.jim-up`/`.jim-down` color tokens.
- AC3 — Per-account list as compact two-column grid with tabular nums: PASS — `.jim-balance-account-row` grid + `.jim-cell-num` class.
- AC4 — Rate-pending indicators (aggregate pill + per-account hourglass): PASS — `.jim-balance-pending` chip + `<Hourglass size={11} />`.
- AC5 — Loading skeleton sized to populated layout: PASS — `BalanceSkeleton` renders bars of matching widths.
- AC6 — Stories cover state machine: PASS — 8 stories.

## Scope coverage

- In scope "internal markup tweaks, preserve props": PASS.
- In scope "tokenised refresh": PASS.
- In scope "Rate-pending pill / icon": PASS.
- In scope "Loading skeleton": PASS.
- In scope "Per-account compact list": PASS.

## Out-of-scope audit

- "New data inputs (sparkline / inspector)": CLEAN.
- "Behaviour changes — props identical": MOSTLY CLEAN — internal mode-toggle state removed; props surface unchanged.

## Integration notes

- §5.3.1: `BalanceWidget` referenced from `FinanceViewBody` + `ComposedDashboard` story. Clean.
- §5.3.2: no stubs introduced. Clean.
- §5.3.3 selectors: all new class names defined in `styles.css`. Clean.

## QA aggregate

PASS — all four gates clean; bundle 811.8 KB.

## Verdict: PASS
