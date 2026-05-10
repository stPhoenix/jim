# F18 — Locale-aware amount formatter

## Purpose

Single helper for displaying amounts in the user's locale and main currency. Reused by every widget. Covers [FR-48](../../context.md#dashboard); contributes to [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- `formatAmount(value: number, currency: string, opts?: { locale?: string })` returning a string via `Intl.NumberFormat`.
- `formatDate(iso: string, fmt: 'short' | 'long')` using `date-fns`.
- Locale resolution (OQ-03 resolved → Obsidian): explicit `opts.locale` → Obsidian moment locale (`window.moment.locale()`) → browser default. No separate plugin setting.

Out of scope:

- Currency conversion (delivered by [F10](../fx-conversion/feature.md)).
- Per-widget custom formats.

## Acceptance criteria

1. `formatAmount(1234.5, 'USD')` returns `$1,234.50` under `en-US`.
2. `formatAmount(-12.3, 'EUR')` returns `-€12.30` under `en-US`.
3. `formatAmount(1234.5, 'EUR', { locale: 'de-DE' })` returns `1.234,50 €`.
4. `formatDate('2026-05-08', 'short')` returns `5/8/2026` under `en-US`.
5. Pure-logic Vitest coverage ≥ 80 %.

## Dependencies

- None.

## Implementation notes

- date-fns usage per [tech-stack.md — Data Layer](../../../../standards/tech-stack.md#data-layer).
- Pure utility per [code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md#imports--module-boundaries) (domain layer, no platform calls).
- Test conventions per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).

## Open questions

- None. OQ-03 resolved → Obsidian moment locale.
