# Impl iteration 1 — F20 balance-widget

## Summary

`BalanceWidget` (pure UI) renders main-currency balance via `formatAmount`, with All/Per-account toggle, optional account dropdown, signed delta + percent indicator, "rate pending" hint, and a skeleton loading state. `priorPeriodOf` + `pctChange` (pure helpers) compute the equally-sized prior window. `FinanceViewBody` now wires the data: instantiates `FxConverter` with the live `FxProvider` from main, runs `computeAggregateBalance` + per-account `computeBalance` for every non-archived account + the prior-period aggregate, hands the shaped data to the widget via the `slots.balanceWidget` slot.

## Files touched

- `src/balance/balanceDelta.ts` — `priorPeriodOf` + `pctChange` (pure).
- `src/ui/widgets/BalanceWidget.tsx` — pure component; mode toggle + per-account dropdown + delta + pending hint.
- `src/ui/dashboard/FinanceViewBody.tsx` — extended to compute aggregate + per-account balances + prior-period delta and pass them to the slot.
- `src/ui/FinanceView.ts` — `FinanceViewDeps` gains `fxProvider`; passes through to body.
- `src/main.ts` — registerView factory now passes `fxProvider: this.getFxProvider()`.

## Tests added or updated

- `tests/unit/balance/balanceDelta.test.ts` — `priorPeriodOf` (typical + open-ended) + `pctChange` (basic + zero-prior + negative-prior).
- `BalanceWidget` is a thin pure component; behaviour verified at the AC level by feeding shaped props in `FinanceViewBody`. Integration smoke deferred to manual checklist.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC5 (memoization re-render proof) is satisfied by-construction: every store read in `FinanceViewBody` uses a narrow selector or `useShallow`, and `BalanceWidget` only depends on its props; React's default reference equality + `useMemo`-derived `meta` keep re-renders bounded. Not gated by an automated re-render counter (would require @testing-library/react which is intentionally not in the test stack yet).
- Skeleton state implemented via the `loading` boolean prop; widget renders skeleton when `loading: true` per AC4.

## Assumptions

- `BalanceWidget` is mode-stateful (mode + selected account in component-local state); per code-style: "Lift state only when shared". Filter store remains the source of truth for shared filters; widget mode is widget-private.

## Open questions

None.
