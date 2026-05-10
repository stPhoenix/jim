# F28 — Full settings tab + currency-switch rerender

## Purpose

Final settings UI hosting all user-facing controls and the currency-switch flow that backfills FX without recomputing stored data. Covers [FR-27](../../context.md#fx) and [FR-55 / FR-56](../../context.md#settings).

## Scope

In scope:

- Settings UI fields:
  - Main currency dropdown (ISO 4217 majors).
  - Soft-delete retention days (integer, default 30).
  - FX provider (read-only "Frankfurter" — v1).
  - Vault-relative DB path (read-only).
  - "Re-fetch missing FX rates" button → invokes [F14 backfillFxRates](../fx-backfill/feature.md).
  - "Open FX rate inspector" button → [F29](../fx-rate-inspector/feature.md).
  - "Download sample CSV" link → [F05](../sample-csv-download/feature.md).
  - "Manage accounts" button → [F27](../account-mgmt-modal/feature.md).
  - "Run retention sweep now" button → [F17](../retention-sweep/feature.md).
- On main currency change:
  1. Persist to `settings(key='main_currency')`.
  2. Compute new distinct `(date, currency → newMain)` pairs missing in cache.
  3. Invoke `backfillFxRates(missing)`.
  4. Notify dashboard store of the change; widgets re-render using existing cached rates.
  5. No stored row is mutated.

Out of scope:

- Provider selection UI (single provider in v1).
- Locale source setting ([OQ-03](../../context.md#open-questions)).

## Acceptance criteria

1. All listed fields render in a single settings tab.
2. Changing retention days updates `settings` and the next sweep uses the new value.
3. Changing main currency:
   - Persists.
   - Triggers backfill for missing pairs only.
   - Re-renders dashboard with no recompute of stored txn rows.
   - Does not bump `updated_at` on any txn row.
4. "Re-fetch missing FX rates" issues a backfill across all known missing pairs.
5. "Download sample CSV" link routes to F05 logic.

## Dependencies

- [F01 — plugin-foundation](../plugin-foundation/feature.md)
- [F05 — sample-csv-download](../sample-csv-download/feature.md)
- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F14 — fx-backfill](../fx-backfill/feature.md)
- [F17 — retention-sweep](../retention-sweep/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md)
- [F27 — account-mgmt-modal](../account-mgmt-modal/feature.md)
- [F29 — fx-rate-inspector](../fx-rate-inspector/feature.md)

## Implementation notes

- Settings UI patterns per [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis).
- Settings persistence via `loadData`/`saveData` mirror plus authoritative storage in `settings` table — split rule per [tech-stack.md — Storage Layout](../../../../standards/tech-stack.md#storage-layout).
- Currency-switch must NOT mutate rows ([FR-27](../../context.md#fx)); enforced by routing through `convert` only.

## Open questions

- None. OQ-02 resolved → see [F29](../fx-rate-inspector/feature.md). OQ-03 resolved → Obsidian moment locale (no plugin setting).
