# F14 — FX backfill — UI

## Layout

```
Status bar — during backfill
┌──────────────────────────────────────────┐
│ Jim: fetching FX (USD→EUR, 2025-12 .. 2026-05) │
└──────────────────────────────────────────┘

Txn table row — rate pending
┌─────────────────────────────────────────────────────────────────────┐
│ 2026-05-09 | Coffee | -12.30 EUR | — pending — [⟳ Retry FX]         │
└─────────────────────────────────────────────────────────────────────┘

Settings button (F28 hosts; action defined here)
┌──────────────────────────────────────────────┐
│ FX rates                                     │
│ Re-fetch missing FX rates [   Re-fetch   ]   │
└──────────────────────────────────────────────┘
```

## State machine

```
[idle] --import done / settings click--> [collecting-pairs]
[collecting-pairs] --no missing pairs--> [idle]
[collecting-pairs] --N missing--> [fetching]
[fetching] --provider ok all--> [persisting]
[fetching] --provider partial--> [persisting-partial]
[fetching] --provider err / abort--> [error]
[persisting] --commit ok--> [idle]
[persisting-partial] --commit ok--> [pending-flagged]
[pending-flagged] --user retry one row--> [retrying-single]
[retrying-single] --ok--> [pending-flagged or idle]
[retrying-single] --err--> [pending-flagged]
```

## Event flow

1. Trigger source either `csv-import` end-of-flow or `settings.reFetchFx` button or per-row `Retry FX`.
2. Plugin computes `distinctPairs` (set of `(date, base, quote)` not in cache).
3. Group → range fetch → upsert cache.
4. Update "rate pending" set for any pairs the provider did not return.
5. Status bar reports progress; final Notice summarises `fetched X rates, M still pending`.

## Component mapping

| Block                    | Implementation                                           | Source                                                                             |
| ------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Status bar progress      | `plugin.addStatusBarItem()`                              | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Pending badge            | React span with Lucide `circle-alert` icon               | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| Retry button             | React button calling `backfillFxRates` for a single pair | same                                                                               |
| Re-fetch settings button | `Setting().addButton(...)`                               | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |

## Storybook

| component                                | story file                        | variants                                                                                      | mocks                                    |
| ---------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `src/ui/finance/FxPendingBadge.tsx`      | `FxPendingBadge.stories.tsx`      | `pending-flagged`, `retrying-single`, `error` (last retry failed tooltip)                     | none                                     |
| `src/ui/finance/FxBackfillStatusBar.tsx` | `FxBackfillStatusBar.stories.tsx` | `collecting-pairs`, `fetching`, `persisting`, `persisting-partial`, `idle`, `pending-flagged` | fake provider in `__stories__/mocks/fx/` |
| `src/ui/settings/RefetchFxRow.tsx`       | `RefetchFxRow.stories.tsx`        | `idle`, `fetching`, `error` (post-error idle with last error tooltip)                         | fake provider                            |

Stories share the Obsidian theme decorator. Add an `fx-mock` decorator that injects a controllable `FxProvider` so success / partial / error states render deterministically.

## Back-link

[← feature.md](./feature.md)
