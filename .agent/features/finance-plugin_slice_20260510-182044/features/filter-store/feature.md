# F11 — Filter store (Zustand)

## Purpose

Single shared Zustand store holding all dashboard filters and a `clearFilters` action. All widgets subscribe via narrow selectors. Pure state — no platform calls. Covers [FR-39 / FR-40 / FR-43](../../context.md#filters); contributes to [NFR-03](../../context.md#non-functional-requirements) and [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- `useFinanceFilterStore` slice: `dateRange: { preset, from?, to? }`, `categories: string[]`, `accounts: string[]`, `currencies: string[]`, `includeDeleted: boolean`.
- Date presets: `this-month`, `last-month`, `ytd`, `last-12-months`, `all-time`, `custom`.
- Resolver `resolveDateRange(preset, today)` returning concrete `{ from, to }` ISO strings using `date-fns`. Pure.
- Actions: `setDateRange`, `toggleCategory`, `setAccounts`, `setCurrencies`, `setIncludeDeleted`, `clearFilters`.
- Default state documented (e.g. `dateRange.preset = 'last-12-months'`, all arrays empty, `includeDeleted = false`).
- Unit tests for resolver and reducers.

Out of scope:

- UI controls (delivered by [F19](../dashboard-shell/feature.md)).
- Persisting filter prefs across sessions (defer; if added later, only via `persist` middleware per code-style guidance).
- Recomputing widget data (each widget owns its memoized derivation).

## Acceptance criteria

1. Default state matches the documented defaults on store init.
2. `toggleCategory('Groceries')` adds it; calling again removes it.
3. `setDateRange({ preset: 'this-month' })` triggers `resolveDateRange` to compute concrete from/to using a fixed clock in tests (`vi.useFakeTimers`).
4. `clearFilters` resets all five fields to defaults atomically.
5. Selectors used in tests confirm reference stability via `useShallow` for multi-field reads.
6. Pure-logic Vitest coverage ≥ 80 %.

## Dependencies

- None.

## Implementation notes

- Store conventions per [code-style.md — Zustand](../../../../standards/code-style.md#zustand): narrow selectors, `useShallow` for multi-reads, mutations as actions, `get()` for cross-action reads.
- Date-fns usage per [tech-stack.md — Data Layer](../../../../standards/tech-stack.md#data-layer).
- Performance budget contract per [context.md — NFR-03](../../context.md#non-functional-requirements).

## Open questions

- OQ-06 (transfers section scope) noted in [context.md](../../context.md#open-questions).
