# Compliance iteration 1 — F21 pies

## Acceptance criteria

- AC1 (expense-vs-income two slices in main currency): PASS — `tests/unit/charts/pieData.test.ts:30`.
- AC2 (signed-amount filter + transfer-exclusion conditional on `accounts[]`): PASS — `tests/unit/charts/pieData.test.ts:51` (excluded when no account filter), `:71` (kept with account filter), `:106`/`:115` (signed-amount filter).
- AC3 (category click toggles): PASS — `src/ui/widgets/Pies.tsx:35` calls `toggleCategory`. `useFinanceFilterStore` toggle behaviour exercised by F11 AC2.
- AC4 (re-click removes): PASS — same path; F11 AC2 covers add-then-remove.
- AC5 (memoised series): PASS — `Pies` wrapped in `React.memo`; data shaped via `useMemo`-equivalent snapshot in `FinanceViewBody`.
- AC6 (no hex literals in chart code): PASS by inspection — `src/ui/widgets/Pies.tsx` and `src/charts/chartTheme.ts` use only CSS-var tokens.

## Scope coverage

- All in-scope bullets implemented (per-component recharts imports, store-driven click handlers, conditional transfer exclusion). PASS.

## Out-of-scope audit

- Cashflow widget / tooltip customisation: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FinanceViewBody` imports `@/ui/widgets/Pies` (anchor `Pies`), `@/charts/pieData` (anchors `expenseVsIncome`, `expenseByCategory`, `incomeByCategory`), `@/transfers/classifyTransfers` (anchors). All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
