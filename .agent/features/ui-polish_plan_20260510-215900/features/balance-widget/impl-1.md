# Impl iteration 1 — F05 balance-widget

## Summary

Replaced the mode-toggle BalanceWidget with a single-KPI layout: header (label + optional FX-pending pill) → hero amount → delta line with `lucide` trend arrow → per-account list pinned below a token-bordered divider. Pending state at aggregate level rendered as a `.jim-balance-pending` chip; per-account pending shown as a 11-px `Hourglass` icon before the amount. Loading state replaced italic "Computing balance…" text with deterministic `.jim-skeleton` bars matching the populated layout (no width-shift after load). Stories expanded to 8 variants.

## Files touched

- `src/ui/widgets/BalanceWidget.tsx` — rewritten to hero-KPI grammar with inline per-account list + `BalanceSkeleton` sub-component; props identical to prior version.
- `src/styles.css` — `.jim-balance-widget` token migration; new `.jim-balance-label`, `.jim-balance-pending`, `.jim-balance-delta-pct`, `.jim-balance-accounts`, `.jim-balance-account-row`, `.jim-balance-account-name`, `.jim-balance-account-amount`, `.jim-balance-skeleton-card` rules.
- `src/ui/widgets/BalanceWidget.stories.tsx` — 8 variants (populated, loading, empty, negative-delta, rate-pending-aggregate, rate-pending-per-account, single-account, many-accounts).

## Tests added or updated

- None — props identical; existing balance tests untouched.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Dropped the mode dropdown (aggregate vs per-account). Reason: F05 ui.md describes hero + inline list as the canonical layout; the dropdown forced a choice that the new layout makes redundant.
- Trend icon added (lucide `TrendingUp`/`TrendingDown`) — feature.md mentions arrow glyph; the icon component is preferred for size consistency.

## Assumptions

- `lucide-react` icons render at 11–12 px without anti-alias issues. They do — already in use elsewhere.

## Open questions

- Whether to surface a "Show only checking" filter directly in this widget. Defer — filter belongs in `FilterBar`.
