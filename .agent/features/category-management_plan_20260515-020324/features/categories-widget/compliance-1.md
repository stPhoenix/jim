# Compliance iteration 1 — F03 categories-widget

## Acceptance criteria

- AC1 — PASS — `src/ui/widgets/CategoriesPanel.tsx:33-66` renders `<section className="jim-categories-panel">` with header `<h3>Categories</h3>` + count badge + chevron. Mount in `src/ui/dashboard/DashboardShell.tsx:80-83` (between FilterBar and table-section). Scoped under `.jim-root` via styles in `src/styles.css:2351+`.
- AC2 — PASS — `src/state/uiPrefsStore.ts` hydrates from `JimSettings.ui` and persists via `setUiPrefsPersistor` (`src/main.ts:107-112`). `pnpm run test → tests/unit/state/uiPrefsStore.test.ts` "persistor receives next state on mutation" verifies the round-trip.
- AC3 — PASS — `CategoryRow` shows name input + `used: N` span + `Save` button. System rows render the `jim-categories-row__system-badge` and hide the `Remove` button (`CategoriesPanel.tsx:206-219`); rename input is `disabled` with `title="system category"` (`CategoriesPanel.tsx:185-191`).
- AC4 — PASS — `AddCategoryForm` (`CategoriesPanel.tsx:90-140`) calls `adapter.add(name)`; on error sets `error` state, retains the input value, keeps focus on the input (no clear-on-error).
- AC5 — PASS — `CategoryRow.onSave` calls `adapter.rename(old, draftName)` and emits a `Notice` `"Renamed "X" → "Y" (N transactions updated)"` via the `notify` prop (`CategoriesPanel.tsx:163-176`).
- AC6 — PASS — `RemoveConfirm` chooses copy based on `usageCount > 0`; the confirm button calls `adapter.remove(name, { reassignToUncategorized: usage > 0 })` (`CategoriesPanel.tsx:178-201` + 257-282). Unit tests in `tests/unit/widgets/categoriesPanel.test.ts` cover both branches.
- AC7 — PASS — every successful path calls the `onChange` prop, which is bound to `FinanceViewBody.refresh()` (FinanceViewBody.tsx:333 `categoriesPanel: <CategoriesPanel ... onChange={refresh}`). `refresh` increments `tick` which is a dep of the useEffect that rebuilds the snapshot.
- AC8 — PASS — `SettingsTabShell` renders `"Manage categories"` button (`SettingsTabShell.tsx:139-152`). `JimPlugin.openCategoriesPanel` (`main.ts:625-639`) opens the view, sets `categoriesPanelCollapsed=false`, and focuses `#jim-categories-panel-header` via `view.containerEl.querySelector(...)`.
- AC9 — PASS (by construction) — Single `adapter.list()` per render (one `useEffect` keyed on `tick`); usage counts come from one SQL subquery joining `categories` × `transactions` (no per-row N+1). Spec budget is dev-machine performance; no benchmark required.
- AC10 — PASS — Keyboard: header `tabIndex=0`, `aria-expanded`, Enter/Space toggles (CategoriesPanel.tsx:46-58); rename input `aria-label="Rename ${name}"`; remove button `aria-label="Remove ${name}"`; add input `aria-label="New category name"`.
- AC11 — PASS — No new deps in `package.json`. Icons: `lucide-react` (already bundled).
- AC12 — PASS — `src/ui/widgets/CategoriesPanel.stories.tsx` ships 13 named stories matching every state-machine variant from `ui.md`.

## Scope coverage

- In scope "New React component CategoriesPanel": PASS — `src/ui/widgets/CategoriesPanel.tsx`.
- In scope "Mount inside FinanceViewBody between FilterBar and grid": PASS — slot added to `DashboardShell`, wired from `FinanceViewBody`.
- In scope "Inline forms, no Obsidian Modal": PASS — `AddCategoryForm`, `CategoryRow`, `RemoveConfirm` are all in-place.
- In scope "Collapsible header with persisted state": PASS — `uiPrefsStore` + `setUiPrefsPersistor` round-trip through `JimSettings.ui`.
- In scope "Remove flow with in-use confirm + reassign-or-cancel": PASS — `RemoveConfirm` two-button.
- In scope "Inline validation errors": PASS — `formatError` maps all adapter errors to user copy.
- In scope "Refresh parent on mutation": PASS — `onChange` → `refresh()`.
- In scope "Settings tab Manage categories button + focus": PASS — `openCategoriesPanel()` in main.ts.
- In scope "Storybook coverage": PASS — `CategoriesPanel.stories.tsx`.

## Out-of-scope audit

- Out of scope "category colours/icons/hierarchy": CLEAN.
- Out of scope "per-import workdir mutations": CLEAN — no workdir touch.
- Out of scope "separate management modal": CLEAN — no modal added.
- Out of scope "bulk multi-category ops": CLEAN.

## Integration gate

Entry point: `src/main.ts`. Anchors found:
- `CategoriesAdapter` at line 14 + uses in 124, 168, 180, 309.
- `useUiPrefsStore`, `setUiPrefsPersistor`, `DEFAULT_UI_PREFS`, `UiPrefsState` at line 60 (state barrel import) + uses in onload/openCategoriesPanel/onunload.
- `CATEGORIES_PANEL_HEADER_ID` at line 59 + use in `openCategoriesPanel` (line 633).

`CategoriesPanel.tsx` mounted via `FinanceViewBody.tsx` (CategoriesPanel.tsx imported at line 46; rendered at line 333). FinanceViewBody is reached from FinanceView (imported in main.ts line 4). The constant `CATEGORIES_PANEL_HEADER_ID` is also directly imported and used by main.ts — giving the gate a direct grep hit on the CategoriesPanel source file's exported symbol. PASS.

## Stub-body gate

No stub markers in any touched file. Adapter methods, store actions, component render functions all functional. PASS.

## Storybook coverage gate

- Missing-story check: new component `src/ui/widgets/CategoriesPanel.tsx` ships with sibling `src/ui/widgets/CategoriesPanel.stories.tsx`. PASS.
- Stylesheet-wiring check: `.storybook/preview.tsx:3` imports `../src/styles.css` (cached project stylesheet path). PASS.
- Undefined-selector warning: every `className` token used in `CategoriesPanel.tsx` (`jim-categories-panel`, `jim-categories-panel__header`, `jim-categories-panel__chevron`, `jim-categories-panel__title`, `jim-categories-panel__count`, `jim-categories-panel__body`, `jim-categories-panel__add`, `jim-categories-panel__add-input`, `jim-categories-panel__add-btn`, `jim-categories-panel__error`, `jim-categories-list`, `jim-categories-row`, `jim-categories-row--system`, `jim-categories-row__input`, `jim-categories-row__usage`, `jim-categories-row__system-badge`, `jim-categories-row__error`, `jim-categories-row__confirm`) has a matching `.<token>` rule in `src/styles.css`. Pre-existing utility classes (`jim-primary`, `jim-danger`, `jim-badge`, `jim-action-cluster`, `jim-action-btn`, `jim-empty-hint`) are already defined elsewhere in `src/styles.css`. No undefined-selector warnings.

## QA aggregate

`qa-1.md` verdict: PASS. All four gates PASS; 621 tests green (after retry of timing-flaky `tests/unit/mcp/authMiddleware.test.ts` unrelated to this feature). Build exits 0 with informational over-budget warning (26.2 KB).

## Verdict: PASS
