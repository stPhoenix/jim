# F03 — Collapsible category-management widget

## Purpose

Give the user a dashboard-level surface to manage the catalogue: add, rename, remove categories with cascade behaviour, usage counts, and a system-row guard. The widget lives inside the FinanceView, is collapsible, and persists its open/closed state across sessions so it does not clutter the dashboard when not in use.

Covers [FR-04](../../context.md#functional-requirements), [FR-05](../../context.md#functional-requirements), [FR-06](../../context.md#functional-requirements), [FR-07](../../context.md#functional-requirements), [FR-08](../../context.md#functional-requirements), [FR-09](../../context.md#functional-requirements), [FR-10](../../context.md#functional-requirements), [FR-11](../../context.md#functional-requirements), [FR-14](../../context.md#functional-requirements), [NFR-01](../../context.md#non-functional-requirements), [NFR-06](../../context.md#non-functional-requirements), [NFR-07](../../context.md#non-functional-requirements), [NFR-08](../../context.md#non-functional-requirements).

## Scope

In scope:

- A new React component `CategoriesPanel` (under `src/ui/widgets/`) consuming `CategoriesAdapter` from F01.
- Mount the panel inside the existing dashboard layout in [src/ui/dashboard/FinanceViewBody.tsx](../../../../../../src/ui/dashboard/FinanceViewBody.tsx) between the `FilterBar` and the main widget grid.
- Inline forms (no Obsidian `Modal`): "Add" row at the top of the list; per-row inline rename + remove controls — pattern mirrors [src/ui/modals/AccountMgmtPanel.tsx](../../../../../../src/ui/modals/AccountMgmtPanel.tsx).
- Collapsible header with chevron + count badge; collapsed state persisted in a Zustand UI store with `persist` middleware (or extension of an existing store; see Implementation notes).
- Remove flow: when the target category's usage count > 0, show an inline confirm prompting "Reassign N transactions to Uncategorized and delete?" with cancel / confirm; otherwise an unconditional confirm.
- Inline validation errors: empty name, > 60 chars, duplicate, system-row attempts.
- After every mutation, call the existing `refresh()` tick mechanism in `FinanceViewBody` so the filter bar, pies, and txn table re-derive immediately.
- Settings tab gains a single button "Manage categories" that opens the FinanceView and scrolls/focuses the panel header.
- Storybook coverage: collapsed, expanded-populated, expanded-empty, adding state, rename inline, remove with usage > 0, remove with usage = 0, error states.

Out of scope:

- Category colours, icons, drag-reorder, hierarchy.
- Per-import workdir mutations (handled implicitly by next import after rename).
- A separate management modal — the widget *is* the surface.
- Bulk operations across multiple categories.

## Acceptance criteria

1. Panel renders inside the dashboard between `FilterBar` and the widget grid, scoped under `.jim-root` ([NFR-07](../../context.md#non-functional-requirements)); header shows `Categories (N)`, a chevron, and a collapse toggle. ([FR-10](../../context.md#functional-requirements))
2. Collapsed state is preserved across FinanceView reopens and plugin restarts via a Zustand store with `persist` middleware. ([FR-09](../../context.md#functional-requirements))
3. Each row shows the category name, `is_system` badge (when applicable), usage count, rename input, save button, and remove button. System rows hide the remove button and disable the rename input with a tooltip. ([FR-07](../../context.md#functional-requirements), [FR-08](../../context.md#functional-requirements))
4. Add flow: input + button at top of the list; submit calls `CategoriesAdapter.add`; on duplicate or validation error, surfaces inline message and keeps focus on the input. ([FR-04](../../context.md#functional-requirements))
5. Rename flow: edit-in-place input, save button calls `CategoriesAdapter.rename`; on success the row re-renders with the new name and emits a `Notice` "Renamed X → Y (Z transactions updated)". ([FR-05](../../context.md#functional-requirements))
6. Remove flow: clicking remove on a row with `usageCount === 0` shows a single confirm ("Remove X?"); on a row with `usageCount > 0` shows a two-button inline panel ("Cancel" / "Reassign N to Uncategorized & remove"). Confirming calls `CategoriesAdapter.remove(name, { reassignToUncategorized: true })`. ([FR-06](../../context.md#functional-requirements))
7. After every successful mutation, the parent `FinanceViewBody`'s `refresh()` is invoked so chips / pies / table reflect the new state within one render cycle. ([FR-11](../../context.md#functional-requirements))
8. Settings tab renders a `Manage categories` button whose click handler opens the FinanceView (if not open) and scrolls/focuses the panel header. ([FR-14](../../context.md#functional-requirements))
9. Initial paint of the panel at 200 catalogue entries and 10 000 transactions completes ≤ 50 ms on the dev machine (one `useEffect` query, no per-row N+1 queries — usage counts come from a single GROUP BY in the adapter). ([NFR-01](../../context.md#non-functional-requirements))
10. All controls are keyboard reachable; chevron uses `aria-expanded`; rename inputs have `aria-label` "Rename <name>"; the remove button has `aria-label` "Remove <name>". ([NFR-06](../../context.md#non-functional-requirements))
11. No new third-party dependencies; icons via `lucide-react`. ([NFR-08](../../context.md#non-functional-requirements))
12. Storybook stories cover every state listed in the [ui.md State machine](./ui.md#state-machine); at minimum: `Collapsed`, `Expanded.Empty`, `Expanded.Populated`, `Adding.Idle`, `Adding.Error`, `Renaming`, `Removing.UnusedConfirm`, `Removing.InUseConfirm`, `SystemRow`.

## Dependencies

- [F01 — Category catalogue schema & adapter](../category-catalogue-schema/feature.md) — provides the adapter and the data shape used by the widget.
- [F02 — `categories_existing` MCP tool reads the catalogue](../categories-mcp-tool/feature.md) — independent of UI but ensures the catalogue is also the MCP source; F03 does not depend on it for compilation, only for plan coherence.
- Plan context — [../../context.md](../../context.md).
- Existing dashboard host — [src/ui/dashboard/FinanceViewBody.tsx](../../../../../../src/ui/dashboard/FinanceViewBody.tsx) (line ~108 `adapters` memo, line ~263 `refresh` callback).
- Existing reference component — [src/ui/modals/AccountMgmtPanel.tsx](../../../../../../src/ui/modals/AccountMgmtPanel.tsx) (in-place edit + per-row save pattern).
- Existing Zustand UI store with `persist` middleware (if any) — [src/state/](../../../../../../src/state/); otherwise add a new store under `src/state/uiPrefsStore.ts`.

## Implementation notes

- [.agent/standards/tech-stack.md — UI Layer](../../../../standards/tech-stack.md) — React 18 function components, Zustand for the collapsed-state flag (with `persist` for cross-session UI prefs), Tailwind utilities + scoped class names, `lucide-react` icons.
- [.agent/standards/code-style.md — React 18](../../../../standards/code-style.md) — function components only, stable callbacks via `useCallback` where passed to memoized children, cleanup any subscriptions.
- [.agent/standards/code-style.md — Zustand](../../../../standards/code-style.md) — narrow selectors, mutations as store actions, `persist` only for UI prefs (collapsed flag qualifies).
- [.agent/standards/code-style.md — Styling (Tailwind + Obsidian)](../../../../standards/code-style.md) — scope under `.jim-root`; Obsidian CSS vars; no `!important`.
- [.agent/standards/code-style.md — Testing (Vitest + msw)](../../../../standards/code-style.md) — Storybook stories carry the visual contract; logic tests on the adapter side (F01). A small unit test verifies the panel's confirm flow logic via a fake adapter.
- [.agent/standards/best-practices.md — Core Principles](../../../../standards/best-practices.md) — KISS: inline forms, no modal hosts; reuse the existing `Notice` adapter for feedback; Framework First: reuse the existing Zustand `persist` setup, do not introduce localStorage helpers.
- [.agent/standards/project-structure.md — `src/ui/`](../../../../standards/project-structure.md) — place the component under `src/ui/widgets/CategoriesPanel.tsx` with a colocated `CategoriesPanel.stories.tsx`; the dashboard mount happens in `FinanceViewBody.tsx`.

## Open questions

- **OQ-F03-1** — Should the panel surface a "Reset to defaults" action that re-runs the seeder? Working assumption: no — risk of silent data loss; defer to a future settings-level action.
- **OQ-F03-2** — Should renaming a category surface the resulting `txnsAffected` count as a confirmation prompt before applying, or only as a post-action toast? Working assumption: post-action `Notice` only — renames are cheap and reversible by renaming back, so a preemptive prompt adds friction.
- **OQ-F03-3** — Should the collapse state be per-vault or global? Working assumption: per-vault (i.e. persisted inside the same Obsidian `loadData/saveData` config mirror as the other plugin settings, not browser localStorage). This matches [.agent/standards/tech-stack.md — Storage Layout](../../../../standards/tech-stack.md).
- **OQ-F03-4** — Should the chips strip in the `FilterBar` also show categories with zero usage (i.e. all catalogue entries)? Working assumption: no — see context [OQ-06](../../context.md#open-questions). Confirm with user during impl.
