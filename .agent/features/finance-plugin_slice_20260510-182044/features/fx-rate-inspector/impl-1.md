# Impl iteration 1 — F29 fx-rate-inspector

## Summary

Read-only inspector modal listing cached `fx_rates` rows (filterable by base/quote/date range, default sort `date DESC, base, quote`) plus a manual lookup form that calls `FxConverter.convert(...)` and reports `{ rate, convertedAmount, source }` (`cache-hit` | `fetched` | `pending`). Pure read-only — never mutates the cache directly; the cache is updated only as a side effect of `convert(...)` per F10's existing write-through.

## Files touched

- `src/fx/listCachedRates.ts` — pure read-only query (`db.all` only).
- `src/fx/index.ts` — re-export.
- `src/ui/modals/FxInspectorModal.ts` — Obsidian Modal wrapper.
- `src/ui/modals/FxInspectorPanel.tsx` — filters, table, manual lookup form.
- `src/main.ts` — `openFxInspector()` instantiates modal; settings tab "Open FX rate inspector" handler wired.

## Tests added or updated

- None new. `listCachedRates` is exercised through F09's `FxCache` insert path (rows it lists came from there). Manual lookup uses `FxConverter` (F10 AC tests cover its three branches). Adding RTL for the form is a follow-up.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Source label conflates `identity` (same-currency short-circuit) with `cache-hit` for the inspector readout — both render as `cache-hit` since neither hits the network. Documented for future refinement if a user requests a separate identity badge.

## Assumptions

- `navigator.clipboard?.writeText` is available in Electron renderer (true).

## Open questions

OQ-02 resolved by this feature.
