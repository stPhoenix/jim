# F26 — Transfer edit flow — UI

## Layout

```
Prompt modal
┌────────────────────────────────────────────┐
│ This is one half of a paired transfer.     │
│                                            │
│ ◉ Edit pair together                       │
│ ◯ Unlink and edit only this row            │
│                                            │
│            [ Cancel ]   [ Continue ]       │
└────────────────────────────────────────────┘

Pair edit modal
┌──────────────────── Edit transfer pair ────────────────────┐
│ Date           [ 2026-05-10 ] (applies to both halves)     │
│ Description    [ To/From Savings ]                         │
│ Category       [ Transfer ]                                │
│                                                            │
│ Half A — Chase Checking                                    │
│   Amount [ -500.00 ]   Currency [ USD ]                    │
│ Half B — Chase Savings                                     │
│   Amount [ +500.00 ]   Currency [ USD ]                    │
│                                                            │
│ [ Cancel ]                              [ Save pair ]      │
└────────────────────────────────────────────────────────────┘
```

## State machine

```
[prompt-open] --select Edit pair--> [pair-edit-open]
[prompt-open] --select Unlink--> [unlinking]
[pair-edit-open] --save--> [pair-saving]
[pair-saving] --validation err--> [pair-edit-error]
[pair-edit-error] --user fixes field--> [pair-edit-open]
```

After `unlinking`, control hands off to [F24](../txn-edit-modal/feature.md) for the standard single-row edit flow — that state belongs to F24's state machine, not this one. After `pair-saving` succeeds, the modal closes (closed = unmounted).

## Event flow

1. Click on paired row → `openTransferEditPrompt(transferId)`.
2. User picks "Edit pair together" → opens pair edit modal showing both halves with constrained synchronisation rules (amount sign, date, category cascade to both).
3. User picks "Unlink and edit only this row" → `unlinkTransferPair(transferId)` clears `transfer_id` on both halves in one transaction → opens [F24](../txn-edit-modal/feature.md) for the selected row.
4. Save in pair modal validates with [F16](../transfer-pairing/feature.md) and persists both halves atomically.

## Component mapping

| Block           | Implementation                   | Source                                                                             |
| --------------- | -------------------------------- | ---------------------------------------------------------------------------------- |
| Prompt modal    | Obsidian `Modal` subclass        | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Pair edit modal | Obsidian `Modal` with React form | same + [code-style.md — Zod](../../../../standards/code-style.md#zod)              |

## Storybook

| component                                  | story file                          | variants                                                                                       | mocks                                |
| ------------------------------------------ | ----------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------ |
| `src/ui/finance/TransferEditPrompt.tsx`    | `TransferEditPrompt.stories.tsx`    | `prompt-open`, `unlinking`                                                                     | none                                 |
| `src/ui/finance/TransferPairEditModal.tsx` | `TransferPairEditModal.stories.tsx` | `pair-edit-open`, `pair-edit-error-amount-mismatch`, `pair-edit-error-date-gap`, `pair-saving` | injected adapter + classify fixtures |

Stories use the Obsidian theme decorator and the `modal-host` decorator from [F24](../txn-edit-modal/ui.md).

## Back-link

[← feature.md](./feature.md)
