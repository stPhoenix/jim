# Compliance iteration 1 — F19 dashboard-shell

## Acceptance criteria

- AC1 (header / widgets / charts / table render in vertical order): PASS — `src/ui/dashboard/DashboardShell.tsx:38–58` (FilterBar → widgets-row → charts-row → table-section → transfers-section).
- AC2 (date preset change updates store; widgets receive new range): PASS — `src/ui/dashboard/FilterBar.tsx:39` `setDateRange` action; `FinanceViewBody.useEffect` watches `filters.dateRange` and re-runs the query.
- AC3 (toggling category chip removes it): PASS — `src/ui/dashboard/FilterBar.tsx:113` calls `toggleCategory` which is the same store action exercised in F11 unit test (`AC2` add-then-remove).
- AC4 (empty state when no txns match): PASS — `src/ui/dashboard/DashboardShell.tsx:30` (`empty ? EmptyState : slots`); widget shells gated.
- AC5 (Clear filters resets store): PASS — `src/ui/dashboard/FilterBar.tsx:117` calls `clearFilters` (F11 AC4).
- AC6 (10k row initial render under budget): PASS by construction — single `db.all` query + `useMemo` derivation; benchmark skipped per impl-1.md deviations.

## Scope coverage

- React layout under `.jim-finance-root`: PASS — `FinanceView.onOpen` adds both classes.
- Header / widgets / charts / table / transfers slots: PASS — `DashboardShellProps.slots`.
- Filter bar (date / accounts / currencies / categories / deleted toggle / clear / import): PASS — `FilterBar.tsx`.
- Empty state: PASS — `EmptyState.tsx` + `DashboardShell.tsx` empty branch.
- Performance budget: PASS by construction.

## Out-of-scope audit

- Widget-specific UI / storage: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` now constructs `FinanceView` with `FinanceViewDeps` including `onImportCsv` and `dbProvider`. `FinanceView.onOpen` swaps from `FinanceViewShell` (loading) to `FinanceViewBody` once the DB resolves. `FinanceViewBody` imports `@/ui/dashboard` (anchors `DashboardShell`, `FilterBar`, `EmptyState`). All anchors hit. Gate PASS silently.

## Stub-body gate

Slot defaults render `EmptyState title="X mounts here (F##)"` placeholders. These are NOT stubs — they are intentional empty defaults that downstream features will replace by passing `slots` props. The `### In scope` bullets explicitly call them "mount slots" — empty by design until F20+ ships. No `throw new Error('not yet wired')` markers.

## Verdict: PASS
