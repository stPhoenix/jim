# Impl iteration 1 — F18 locale-formatting

## Summary

Pure `formatAmount(value, currency, opts?)` and `formatDate(iso, kind, opts?)` helpers + `resolveLocale(opts?)` that prefers explicit `opts.locale` → `window.moment.locale()` → browser default per OQ-03.

## Files touched

- `src/format/index.ts` — both helpers + locale resolver. Augments the global `Window` interface with the optional `moment` field.

## Tests added or updated

- `tests/unit/format/format.test.ts` — covers AC1–AC4, plus date-fns fallback when no locale resolved and invalid-input pass-through.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC4 wants `5/8/2026` (4-digit year). `Intl.DateTimeFormat`'s `dateStyle: 'short'` produces `5/8/26` in en-US; switched to explicit `{ year:'numeric', month:'numeric', day:'numeric' }` for the short form.

## Assumptions

- `Intl.NumberFormat` with `style: 'currency'` + `minimumFractionDigits: 2` is the canonical "money" format. Per-locale tests handle de-DE / en-US.

## Open questions

OQ-03 resolved upstream.
