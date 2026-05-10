# F27 — Account management modal — UI

## Layout

```
┌────────────────────── Manage accounts ─────────────────────┐
│ ☐ Include archived                                          │
├─────────────────────────────────────────────────────────────┤
│ ● Chase Checking      [name input]    [color]   [Archive]   │
│   Opening balances                                          │
│     2025-12-31  100.00 USD  "Year-end snapshot"  [✎][🗑]    │
│     [+ Add entry]                                           │
├─────────────────────────────────────────────────────────────┤
│ ● Revolut EUR         [name input]    [color]   [Archive]   │
│   Opening balances                                          │
│     2026-01-01  250.00 EUR                       [✎][🗑]    │
│     [+ Add entry]                                           │
├─────────────────────────────────────────────────────────────┤
│ Archived (when toggle on)                                   │
│ ○ Cash (archived)     [name input]    [color]   [Restore]   │
└─────────────────────────────────────────────────────────────┘

Add opening balance entry
┌──────────────────────────────────────────────┐
│ Date     [ 2026-01-01 ]                      │
│ Amount   [ 250.00 ]   Currency [ EUR ▾ ]     │
│ Note     [ Year-end snapshot       ]         │
│ [ Cancel ]                  [ Save entry ]   │
└──────────────────────────────────────────────┘
```

## State machine

```
[open:listing] --rename input change--> [open:editing]
[open:editing] --save--> [open:saving]
[open:saving] --done--> [open:listing]
[open:listing] --add OB clicked--> [open:add-ob-form]
[open:add-ob-form] --save--> [open:saving-ob]
[open:saving-ob] --done--> [open:listing]
[open:listing] --close with drafts--> [confirm-discard]
[confirm-discard] --cancel--> [open:listing]
```

Archive / unarchive shares the `open:saving` state (transient persistence). Closing without drafts unmounts the modal.

## Event flow

1. Settings button "Manage accounts" → `openAccountManagementModal()`.
2. Modal mounts React via portal; lists accounts via [F06](../accounts-adapter/feature.md).
3. Each account row maintains local draft state; saving calls adapter and refreshes list.
4. Opening balances loaded via [F07](../opening-balances/feature.md) per account on row expansion.
5. Close with unsaved drafts triggers confirm modal.

## Component mapping

| Block         | Implementation                                 | Source                                                                             |
| ------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| Modal host    | Obsidian `Modal`                               | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Color picker  | Native `<input type="color">` wrapped in React | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| OB entry form | Modal-in-modal or inline expansion             | same                                                                               |

## Storybook

| component                                    | story file                           | variants                                                                                                                          | mocks                                                          |
| -------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `src/ui/settings/AccountManagementModal.tsx` | `AccountManagementModal.stories.tsx` | `open:listing`, `open:editing`, `open:saving`, `open:add-ob-form`, `open:saving-ob`, `confirm-discard`, archived-included variant | injected accounts/OB fixtures in `__stories__/mocks/accounts/` |
| `src/ui/settings/AccountRow.tsx`             | `AccountRow.stories.tsx`             | `idle`, `editing-name`, `editing-color`, `archived`                                                                               | row fixtures                                                   |
| `src/ui/settings/OpeningBalanceList.tsx`     | `OpeningBalanceList.stories.tsx`     | `empty`, `populated`, `editing-entry`                                                                                             | OB fixtures                                                    |
| `src/ui/settings/OpeningBalanceForm.tsx`     | `OpeningBalanceForm.stories.tsx`     | `idle`, `validation-error`, `saving`                                                                                              | none                                                           |

Stories use the Obsidian theme decorator and the `modal-host` decorator from [F24](../txn-edit-modal/ui.md).

## Back-link

[← feature.md](./feature.md)
