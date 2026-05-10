# Impl iteration 1 — F10 fx-conversion

## Summary

`FxConverter` class with `convert(amount, from, to, date)` returning a `RateResult` discriminated union (`ok` with `source: 'identity' | 'cache' | 'provider'` or `pending`). Same-currency short-circuit; cache lookup; on miss, provider call + write-through; on provider error, log warn + `{ kind: 'pending' }` (never throws to caller).

## Files touched

- `src/fx/convert.ts` — `FxConverter` class + `RateResult` type.
- `src/fx/index.ts` — re-export `FxConverter` / `RateResult`.

## Tests added or updated

- `tests/unit/fx/convert.test.ts` — covers AC1 (identity), AC2 (cache hit), AC3 (miss → provider → write-through; second call hits cache; provider invoked exactly once), AC4 (provider failure → pending + warn-level log).

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- Added `source` and `rate` fields to the `ok` variant for downstream display ("rate inspector", F29) and for tests to assert provenance. Optional fields; pure additive.

## Assumptions

None.

## Open questions

None.
