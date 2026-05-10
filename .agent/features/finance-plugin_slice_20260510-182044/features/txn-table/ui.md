# F23 — Transaction table — UI

## Layout

```
┌────────────────────────────────────────────────────────────────────────────┐
│ Transactions                                                  ☐ Show deleted │
├──────────┬──────────┬─────────┬──────────────┬───────┬─────┬────────┬────────┤
│ Date ▼   │ Account  │ Category │ Description │ Orig  │ Cur │ Main   │ ⋯     │
├──────────┼──────────┼─────────┼──────────────┼───────┼─────┼────────┼────────┤
│ 2026-05-09│ Chase   │ Salary  │ ACME Payroll │ +2500 │ USD │ $2500  │ ✎ 🗑   │
│ 2026-05-09│ Revolut │ Coffee  │ Cafe Central │ -12.30│ EUR │ ⚠ pend │ ✎ 🗑 ⟳ │
│ 2026-05-08│ Chase   │ Groc.   │ Whole Foods  │ -42.50│ USD │ -$42.5 │ ✎ 🗑   │
│ ⋯ (virtualised)                                                              │
└──────────────────────────────────────────────────────────────────────────────┘

Soft-deleted row (when toggle on)
┌─────────────────────────────────────────────────────── (low opacity) ─────┐
│ 2026-05-08│ Chase   │ Tax     │ ACME refund │ +20   │ USD │ $20    │ ↺    │
└─────────────────────────────────────────────────────────────────────────────┘
```

## State machine

```
[mounted:computing-rows] --rows ready--> [populated]
[populated] --filter change--> [populated:computing-rows]
[populated] --header click--> [populated:resorting]
[populated:resorting] --new sort applied--> [populated]
[populated] --toggle showDeleted on--> [populated:include-deleted]
[populated:include-deleted] --restore clicked--> [populated:restoring]
[populated:restoring] --restore done--> [populated:include-deleted]
[populated] --rows empty--> [empty]
```

Row click opens [F24](../txn-edit-modal/feature.md) — that modal owns its own state, not represented here.

## Event flow

1. Hook reads filtered + sorted rows; converts amounts to main currency lazily per row.
2. Virtualised list renders only visible rows.
3. Row click → opens edit modal (F24).
4. Restore action → adapter call → store update → re-render.
5. Show-deleted toggle dispatches `setIncludeDeleted` on the filter store (F11).

## Component mapping

| Block            | Implementation                                | Source                                                                                    |
| ---------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Table layout     | Tailwind grid under `.jim-finance-root`       | [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian) |
| Virtualised body | In-tree window helper (no external table lib) | [tech-stack.md — Bundle Budget](../../../../standards/tech-stack.md#bundle-budget)        |
| Sort header      | React button with Lucide arrows               | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)                  |
| Status badge     | React span + Lucide icon                      | same                                                                                      |
| Restore button   | React button calling adapter                  | same                                                                                      |

## Storybook

| component                              | story file                      | variants                                                                                                                                                             | mocks                                            |
| -------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `src/ui/finance/TxnTable.tsx`          | `TxnTable.stories.tsx`          | `mounted-computing-rows`, `populated`, `populated-with-virtualisation` (5k rows), `populated:resorting`, `populated:include-deleted`, `populated:restoring`, `empty` | canned txn fixtures in `__stories__/mocks/txns/` |
| `src/ui/finance/TxnRow.tsx`            | `TxnRow.stories.tsx`            | `default`, `rate-pending`, `orphan-transfer`, `invalid-transfer`, `soft-deleted`                                                                                     | row fixtures                                     |
| `src/ui/finance/TxnSortHeader.tsx`     | `TxnSortHeader.stories.tsx`     | `unsorted`, `asc`, `desc`                                                                                                                                            | none                                             |
| `src/ui/finance/ShowDeletedToggle.tsx` | `ShowDeletedToggle.stories.tsx` | `off`, `on`                                                                                                                                                          | filter-store-mock                                |

Stories use the Obsidian theme decorator. Reuse `filter-store-mock` from [F19](../dashboard-shell/ui.md) for show-deleted state.

## Back-link

[← feature.md](./feature.md)
