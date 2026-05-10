# F24 — Txn edit modal — UI

## Layout

```
┌──────────────────────────── Edit transaction ────────────────────────────┐
│                                                                           │
│ Date          [ 2026-05-09 ]                                              │
│ Account       [ Chase Checking ▾ ]                                        │
│ Amount        [ -42.50      ]   Currency [ USD ▾ ]                        │
│ Category      [ Groceries           ]                                     │
│ Description   [ Whole Foods Market  ]                                     │
│ Transfer id   [                     ]                                     │
│ Transaction id[ BANK-TXN-998877     ] ⚠ external bank id — change with care│
│                                                                           │
│ [ Delete ]                              [ Cancel ] [ Save ]               │
└───────────────────────────────────────────────────────────────────────────┘

Validation error (inline)
┌────────────────────────────┐
│ Amount [ 0 ] non-zero req. │
└────────────────────────────┘

Soft-delete confirm (paired transfer)
┌──────────────────────────────────────────┐
│ This is one half of a paired transfer.   │
│ Both halves will be soft-deleted.        │
│ [ Cancel ]   [ Delete pair ]             │
└──────────────────────────────────────────┘
```

## State machine

```
[open:create:idle] --field change--> [open:create:editing]
[open:edit:idle] --field change--> [open:edit:editing]
[open:*:editing] --validation pass--> [open:*:dirty]
[open:*:editing] --validation fail--> [open:*:invalid]
[open:*:invalid] --user fixes field--> [open:*:editing]
[open:*:dirty] --save--> [open:*:saving]
[open:*:saving] --persist err--> [open:*:save-error]
[open:*:save-error] --retry--> [open:*:saving]
[open:edit:*] --delete clicked, paired--> [open:edit:confirm-pair-delete]
[open:edit:confirm-pair-delete] --confirm--> [open:edit:deleting]
```

Modal mounts at `open:create:idle` or `open:edit:idle` and unmounts on save success / cancel — those terminal transitions are not visual states.

## Event flow

1. Caller invokes `openTxnModal({ mode: 'edit', txnId })` or `openTxnModal({ mode: 'create' })`.
2. Modal mounts React via portal; form state initialised from txn or empty defaults.
3. On field change, Zod validates incrementally; per-field errors shown.
4. On Save, adapter call updates / inserts the row.
5. On Delete with paired transfer, confirm modal opens before adapter call.
6. Close → `root.unmount()`.

## Component mapping

| Block                      | Implementation            | Source                                                                             |
| -------------------------- | ------------------------- | ---------------------------------------------------------------------------------- |
| Modal host                 | Obsidian `Modal` subclass | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Form                       | React + Zod resolver      | [code-style.md — Zod](../../../../standards/code-style.md#zod)                     |
| Currency / Account selects | Custom React select       | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| Confirm dialog             | Nested Obsidian `Modal`   | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |

## Storybook

| component                              | story file                      | variants                                                                                                                                                                                             | mocks                                                                          |
| -------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/ui/finance/TxnEditModal.tsx`      | `TxnEditModal.stories.tsx`      | `open:create:idle`, `open:edit:idle`, `open:edit:editing`, `open:edit:invalid`, `open:edit:dirty`, `open:edit:saving`, `open:edit:save-error`, `open:edit:confirm-pair-delete`, `open:edit:deleting` | injected adapter mocks; injected `txn` fixtures from `__stories__/mocks/txns/` |
| `src/ui/finance/TxnIdWarning.tsx`      | `TxnIdWarning.stories.tsx`      | `idle`, `editing` (warning visible)                                                                                                                                                                  | none                                                                           |
| `src/ui/finance/PairDeleteConfirm.tsx` | `PairDeleteConfirm.stories.tsx` | `confirm-pair-delete`                                                                                                                                                                                | static pair fixture                                                            |

Stories use the Obsidian theme decorator. Reuse `filter-store-mock` and add a `modal-host` decorator that renders the modal inline in Storybook (no real Obsidian).

## Back-link

[← feature.md](./feature.md)
