# F20 — Balance widget

## Purpose

Display the aggregate balance (or per-account balance) in main currency, with a toggle and a change-since-prior-period indicator. Covers [FR-46](../../context.md#dashboard).

## Scope

In scope:

- Two display modes: `aggregate` (default) and `per-account` (dropdown selector).
- Computed from [F15 computeBalance](../balance-computation/feature.md) using the active filter date range.
- Change indicator: signed delta vs the previous equally-sized period (e.g. last 12 months → previous 12 months).
- Skeleton while computing; "rate pending" indicator when `computeBalance` flips the flag.

Out of scope:

- Pie/cashflow logic.
- Account creation / archive UI ([F27](../account-mgmt-modal/feature.md)).

## Acceptance criteria

1. Aggregate mode shows `formatAmount(balance, mainCurrency)` with no breakdown.
2. Per-account mode dropdown lists non-archived accounts; selection switches the displayed value.
3. Change indicator: e.g. with current period balance `1000` and prior `800`, displays `+200 (+25 %)` in the main currency.
4. When the underlying computation reports `ratePending`, the widget shows a small "rate pending" hint and the balance is still displayed (excluded rows are skipped).
5. Re-renders only when the relevant slice of the filter store changes (verified via memoization tests).

## Dependencies

- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F15 — balance-computation](../balance-computation/feature.md)
- [F18 — locale-formatting](../locale-formatting/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md)

## Implementation notes

- React rules per [code-style.md — React 18](../../../../standards/code-style.md#react-18); pass already-shaped props to the chart-like inner widget.
- Selector hygiene per [code-style.md — Zustand](../../../../standards/code-style.md#zustand).

## Open questions

- None feature-specific.
