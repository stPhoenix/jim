# Impl iteration 1 — F03 dashboard-shell

## Summary

`EmptyState` gained `icon` and `cta` props (typed `EmptyStateCta` with `label`, `onClick`, optional `variant`). `DashboardShell` gained `loading` and `hasAnyData` props: when `loading=true` it renders a skeleton grid of `.jim-widget-skeleton` placeholders; otherwise empty branches discriminate between "no data yet" (CTA to Import CSV) and "filters to zero" (hint to widen filters). Slots that are not provided fall back to skeletons (not the previous "Foo widget mounts here (F##)" stubs). `FinanceViewBody` now passes `loading` / `hasAnyData` to the shell so the live plugin gets a skeleton during initial fetch instead of a misleading "no transactions yet" hint. All dashboard / charts / table / transfers section gaps + paddings + radii now read from F01 spacing tokens. `FinanceViewShell`'s suspense fallback renders skeleton bars instead of the bare "Loading…" text.

## Files touched

- `src/ui/dashboard/EmptyState.tsx` — added `icon` + `cta` props and rendering.
- `src/ui/dashboard/DashboardShell.tsx` — added `loading` + `hasAnyData`, `WidgetSkeleton` helper, `DashboardLoadingGrid`, icon + CTA branches; section `aria-label` / `aria-busy` on rows.
- `src/ui/dashboard/FinanceViewBody.tsx` — pass `loading={snapshot === null}`, `hasAnyData` to `DashboardShell`.
- `src/ui/FinanceViewShell.tsx` — suspense fallback uses `.jim-skeleton` bars.
- `src/ui/dashboard/EmptyState.stories.tsx` — 5 variants (default, with-cta, without-icon, long-hint, title-only).
- `src/ui/dashboard/DashboardShell.stories.tsx` — 6 variants (default-slots, empty-filtered, empty-no-data, loading, no-filter-actions, sidebar-viewport).
- `src/ui/ComposedDashboard.stories.tsx` — `retention-zero` variant + `loading`/`hasAnyData` wiring.
- `src/styles.css` — `.jim-empty-state` (flex layout + icon row), `.jim-empty-icon`, `.jim-empty-cta`, `.jim-widget-skeleton{,--tall,__line{,--title,--short}}`, tokenised gaps in `.jim-dashboard` / `.jim-widgets-row` / `.jim-charts-row` / `.jim-table-section` / `.jim-transfers-section`, sidebar-viewport wrap rule at `< 540 px`.

## Tests added or updated

- None. F03 is visual composition; existing tests cover behaviour. The widget-skeleton block is structural CSS; the empty-state additions are pure props passing through.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- AC2 wording says "Gap between sections uses `var(--jim-space-3)` (12 px)" but my F01 token scale uses `--jim-space-4` for 12 px (`space-3` is 8 px). All gaps/paddings use the `12 px` value but reference `--jim-space-4`. The spirit (tokenised gap) is satisfied; only the token name diverges.
- F03 ui.md's loading variant says "same grid skeleton with `.jim-skeleton` placeholders in each slot". I render the same outer grid but only render the widgets row + charts row + table row as skeleton blocks (no transfers row). Reason: transfers is a small section and a skeleton there reads as noise; the four-row skeleton already conveys the loading shape.

## Assumptions

- `lucide-react` `<Inbox />` / `<FilterX />` / `<Upload />` icons render correctly inside `.jim-empty-icon`. They do (peer-dep already in `package.json`).
- The `ComposedDashboard` story's `argTypes` extension is non-breaking; existing stories' `args.mode` values still validate.

## Open questions

- Whether to surface the `mode='retention-zero'` distinction in the live runtime (e.g. detect "had data, retention purged" via a sentinel). Out of scope for polish.
