# F04 — UI: FilterBar

## Layout

```
+------------------------------------------------------------------------+
| .jim-filter-bar                                                        |
|  Row 1 (controls):                                                     |
|    [Date range ▾] [Accounts ▾] [Categories ▾] [Currencies ▾] [✓ Deleted] |
|  Row 2 (chips, when filters active):                                   |
|    (acct: Checking ✕) (cat: Groceries ✕) (cur: EUR ✕)                  |
|  Row 3 (actions):                                                      |
|    [Clear filters] (tertiary)         [Main currency: EUR] (badge)     |
|                                                       [Import CSV] (primary) |
+------------------------------------------------------------------------+
```

At sidebar width (< 360 px) all rows wrap; controls stack vertically.

## State machine

```
idle (no filters) ──(user picks dim value)──▶ filters-active
filters-active ──(remove last chip)──▶ idle
filters-active ──(click Clear filters)──▶ idle
any ──(import in progress)──▶ disabled
disabled ──(import complete)──▶ previous
```

## Event flow

1. User selects a value in a control → Zustand action toggles filter state.
2. Filter chip appears with `.jim-chip jim-chip-active`.
3. User clicks chip ✕ → Zustand removes filter → chip disappears.
4. User clicks `Clear filters` → Zustand `clearFilters()` → all chips disappear.
5. User clicks `Import CSV` → host opens file picker via `onImportCsv` prop.
6. While host runs import, parent passes `disabled` prop → all controls + buttons take `:disabled` state from base CSS.

## Component mapping

- [`FilterBar`](../../../../../src/ui/dashboard/FilterBar.tsx) — sole component.
- Zustand store: `useFinanceFilterStore` (selector-based reads as required by [code-style.md § Zustand](../../../../standards/code-style.md)).
- No new sub-components.

## Storybook

| component   | story file                               | variants                                                                                                                                                                | mocks                                                                                                                                                             |
| ----------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FilterBar` | `src/ui/dashboard/FilterBar.stories.tsx` | filter:idle, filter:few-active, filter:many-active, filter:sidebar-viewport, filter:wide-viewport, filter:disabled (loading), filter:no-options (degenerate empty repo) | inline fixtures (accounts, categories, currencies arrays) + `useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE })` in a decorator to reset between stories |

Every State-machine state has ≥ 1 variant: idle→filter:idle; filters-active→filter:few-active + filter:many-active; disabled→filter:disabled. Viewport coverage: filter:sidebar-viewport, filter:wide-viewport.

Decorator: F02 `jimTheme` toolbar global verifies both themes; viewport globals exercise sidebar / narrow / wide.

## Back-link

- [./feature.md](./feature.md)
