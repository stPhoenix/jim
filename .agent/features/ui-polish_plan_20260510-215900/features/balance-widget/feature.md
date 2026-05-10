# F05 — BalanceWidget polish

## Purpose

Lift `BalanceWidget` from "amount + delta + list" to a single dominant KPI with secondary structure. See [context.md#fr-06](../../context.md). The aggregate balance should read as the hero, delta as a clear up/down signal, per-account breakdown as a compact secondary list. Rate-pending should not collapse to italic text.

## Scope

In scope:

- `src/ui/widgets/BalanceWidget.tsx` — internal markup tweaks; preserve current props.
- `.jim-balance-widget`, `.jim-balance-header`, `.jim-balance-amount`, `.jim-balance-delta`, `.jim-balance-skeleton` styles refreshed to F01 tokens.
- Rate-pending state moves to a small `.jim-rate-pending` pill (warning tone), not italic text.
- Loading state uses `.jim-skeleton` blocks (one for amount, one for delta, three for per-account rows).
- Per-account breakdown becomes a compact `.jim-balance-accounts` list with two columns (name | amount), tabular nums, and a `--jim-color-warning` indicator on rows where `ratePending` is true.

Out of scope:

- New data inputs (no FX rate inspector inline, no sparkline).
- Behaviour changes — props identical.

## Acceptance criteria

1. Aggregate amount uses `--jim-font-2xl` (24 px), weight 600, `--text-normal`; nothing else inside the widget uses that ramp. — covers FR-06.
2. Delta line uses `--jim-color-success` for positive, `--jim-color-danger` for negative; arrow glyph (`↑` / `↓`) sized via `--jim-font-md`. — covers FR-06.
3. Per-account list renders inside `.jim-balance-accounts` with `display: grid`; columns `name`, `amount`; amounts right-aligned with tabular-nums. — covers FR-06.
4. Rate-pending: aggregate level renders a small `.jim-rate-pending` chip beside the amount; per-account level renders a `⏳` icon (Lucide `Hourglass`) before the amount. — covers FR-06.
5. Loading state renders deterministic skeleton bars sized to match the populated state (no width shift after load). — covers FR-06, FR-13.
6. `BalanceWidget.stories.tsx` covers all variants in the State machine. — covers FR-06.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- Anchors: [context.md#fr-06](../../context.md).

## Implementation notes

- Component placement, props-only-IO, no platform imports: [project-structure.md `src/ui/widgets/`](../../../../standards/project-structure.md) + [code-style.md § React 18](../../../../standards/code-style.md).
- Loading skeleton pattern reuses the `.jim-skeleton` utility from [./../design-tokens/feature.md](../design-tokens/feature.md).
- Numeric formatting (locale) — defer to [`src/format/`](../../../../standards/project-structure.md); do not reimplement.

## Open questions

- Whether to surface a tiny sparkline of the last 6 weeks of net balance. Resolution: defer; not in scope of polish.
- Whether negative balance amount should use the danger color directly. Resolution: keep `--text-normal` for amount, danger color reserved for delta — avoids fatigue.
