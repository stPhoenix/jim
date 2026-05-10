# F25 — Transfers section — UI

## Layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Transfers                                                                │
├──────────┬───────────────┬───────────────┬───────┬─────┬────────┬────────┤
│ Date ▼   │ From          │ To            │ Orig  │ Cur │ Main   │ Status │
├──────────┼───────────────┼───────────────┼───────┼─────┼────────┼────────┤
│ 2026-05-10│ Chase Checking│ Chase Savings │ 500   │ USD │ $500   │ paired │
│ 2026-05-08│ Revolut EUR   │ —             │ -300  │ EUR │ -$320  │ orphan │
│ 2026-04-21│ Chase Checking│ Cash          │ -100  │ USD │ -$100  │ invalid│
└──────────┴───────────────┴───────────────┴───────┴─────┴────────┴────────┘

Empty state
┌──────────────────────────────────┐
│ No transfers in current range.   │
└──────────────────────────────────┘
```

## State machine

```
[mounted:computing] --classify done--> [populated]
[populated] --filter change--> [populated:computing]
[populated] --header click--> [populated:resorting]
[populated:resorting] --new sort applied--> [populated]
[populated] --rows empty--> [empty]
```

Row click on a paired row delegates to [F26](../transfer-edit-flow/feature.md); row click on orphan / invalid delegates to [F24](../txn-edit-modal/feature.md). Those flows own their own state.

## Event flow

1. Hook `useTransfers()` runs `classifyTransfers` over the filtered txn set.
2. Rows rendered with status badges.
3. Click on a paired row → calls `openEditPairPrompt(transferId)` from [F26](../transfer-edit-flow/feature.md).
4. Click on orphan / invalid → opens [F24 txn-edit-modal](../txn-edit-modal/feature.md) for that single half.

## Component mapping

| Block          | Implementation           | Source                                                                                    |
| -------------- | ------------------------ | ----------------------------------------------------------------------------------------- |
| Section layout | Tailwind grid            | [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian) |
| Status badge   | React span + Lucide icon | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)                  |

## Storybook

| component                                | story file                        | variants                                                                                                              | mocks                                               |
| ---------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `src/ui/finance/TransfersSection.tsx`    | `TransfersSection.stories.tsx`    | `mounted-computing`, `populated`, `populated:resorting`, `empty`                                                      | classify fixtures in `__stories__/mocks/transfers/` |
| `src/ui/finance/TransferRow.tsx`         | `TransferRow.stories.tsx`         | `paired`, `orphan`, `invalid-same-account`, `invalid-amount-mismatch`, `invalid-date-gap`, `invalid-pair-cardinality` | per-status fixtures                                 |
| `src/ui/finance/TransferStatusBadge.tsx` | `TransferStatusBadge.stories.tsx` | `paired`, `orphan`, `invalid`                                                                                         | none                                                |

Stories use the Obsidian theme decorator. Reuse `filter-store-mock` and the `theme-toggle` decorator from [F21](../pies/ui.md).

## Back-link

[← feature.md](./feature.md)
