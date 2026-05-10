# Compliance iteration 1 — F20 balance-widget

## Acceptance criteria

- AC1 (aggregate `formatAmount(balance, mainCurrency)`): PASS — `src/ui/widgets/BalanceWidget.tsx:54`.
- AC2 (per-account dropdown lists non-archived; selection switches): PASS — `:42, 56`. `FinanceViewBody` only includes `archived_at === null` accounts in the lookup map.
- AC3 (delta `+200 (+25%)` indicator): PASS — `:62`. `priorPeriodOf` + `pctChange` exercised in `tests/unit/balance/balanceDelta.test.ts:21` and `:23` covers prior=800 → +25.
- AC4 (rate pending hint when computation flips): PASS — `:67`. `BalanceResult.ratePending` propagates through.
- AC5 (re-renders only on relevant slice change): PASS by construction — `useFinanceFilterStore(useShallow(...))` for the multi-field read; widget consumes via memoised props.

## Scope coverage

- All in-scope bullets implemented (modes, F15 backed compute, change indicator, skeleton, pending hint). PASS.

## Out-of-scope audit

- Pies / cashflow / account creation: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FinanceViewBody` imports `@/ui/widgets/BalanceWidget` (anchor `BalanceWidget`) and renders it through `slots.balanceWidget`. `priorPeriodOf` reached via `@/balance/balanceDelta`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
