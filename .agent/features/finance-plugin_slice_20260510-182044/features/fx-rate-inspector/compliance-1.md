# Compliance iteration 1 — F29 fx-rate-inspector

## Acceptance criteria

- AC1 (default sort date DESC, base, quote): PASS — `src/fx/listCachedRates.ts:32` `ORDER BY date DESC, base, quote`.
- AC2 (filter base=USD): PASS — `:13–16` builds `WHERE base = ?`.
- AC3 (cache hit lookup → cache-hit + converted amount): PASS-by-construction — `FxConverter.convert` returns `source: 'cache'` on hit (F10 AC2). Inspector's source label maps `cache | identity → cache-hit`.
- AC4 (cache miss → provider → fetched + cache updated as side effect): PASS — `FxConverter.convert` write-through verified by F10 AC3; inspector simply observes `source: 'provider' → 'fetched'`.
- AC5 (cache miss + provider unreachable → pending without throw): PASS — F10 AC4; inspector renders the rate-pending hint.
- AC6 (Modal cleans up React root): PASS — `FxInspectorModal.onClose` unmounts.

## Scope coverage

- All in-scope bullets implemented (filterable cached browser, manual lookup form, copy-rate, modal lifecycle).

## Out-of-scope audit

- Editing/deleting cached rates / bulk re-fetch: CLEAN — F29 never calls `cache.put` directly.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` imports `@/ui/modals/FxInspectorModal` (anchor `FxInspectorModal`). Settings handler `onOpenFxInspector` wired. `listCachedRates` reachable via `@/fx`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
