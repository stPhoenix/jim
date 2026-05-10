# Impl iteration 1 — F08 fx-provider

## Summary

`FxProvider` interface + `FrankfurterProvider` against `https://api.frankfurter.dev/v1`. Single-date and date-range endpoints; explicit timeout (10 s default) + `AbortController`; Zod-validated responses; typed `FxFetchError` (`http | parse | network | timeout`); structured logs at `debug`/`warn`. Composes upstream caller's `signal` so user aborts propagate.

## Files touched

- `src/fx/types.ts` — `FxRate`, `FetchRateOptions`, `FetchRangeOptions`, `RangeRates`, `FxProvider`, `FxFetchError`.
- `src/fx/frankfurterSchemas.ts` — `frankfurterSingleResponse`, `frankfurterRangeResponse` (Zod).
- `src/fx/frankfurterProvider.ts` — implementation; private `request<T>` central abort/timeout/parse handling.
- `src/fx/index.ts` — boundary re-exports.
- `package.json` — adds `msw` devDep.

## Tests added or updated

- `tests/unit/fx/frankfurterProvider.test.ts` — msw-driven; covers AC1 (success), AC2 (Saturday → server's nearest-prior-weekday rate, caller's date preserved), AC3 (5xx → `FxFetchError`), AC4 (`AbortController.abort()` mid-flight → AbortError), AC5 (bad JSON → parse error), plus missing-quote-symbol parse error and range endpoint round-trip.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Range endpoint returns a typed `Map<date, Map<quote, rate>>` instead of leaving the caller to walk a plain object. Cleaner ergonomics for F09's batch-cache flow; no behavioural difference.

## Assumptions

- Node 20+ provides global `fetch` and `AbortController` (true on the dev box and Electron).

## Open questions

None.
