# F08 — UI: Modal forms

## Layout

```
+----------------------------------------+
| Edit transaction                       |  ← .jim-form-title
| Adjust amount, category, or transfer.  |  ← .jim-form-helper (optional)
|----------------------------------------|
| Date *           [2026-05-08]          |
| Amount *         [-42.50]              |
| Currency *       [EUR ▾]               |
| Description      [Carrefour]           |
| Category         [Groceries ▾]         |
| Account *        [Checking ▾]          |
| Transfer pair    [─── none ───]        |
|                                        |
| ! Amount must be non-zero              |  ← .jim-form-error (inline)
|----------------------------------------|
| [Delete] (danger)        [Cancel] [Save] |  ← .jim-form-actions
+----------------------------------------+
```

`TransferPairPrompt` is shorter (prompt + 3-button cluster); `TransferPairEditForm` is two-column for left-leg / right-leg.

## State machine

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> dirty: user edits any field
  dirty --> invalid: zod validation fails
  invalid --> dirty: user fixes field
  dirty --> submitting: user clicks Save
  submitting --> done: success
  submitting --> dirty: error from adapter
  any --> cancelled: user clicks Cancel
```

## Event flow

1. Host opens modal; passes initial values + callbacks.
2. Form mounts; first field auto-focused (modal host behaviour).
3. User edits → local state updates → zod validates on blur or submit.
4. Save: disabled when invalid; enabled when valid + dirty.
5. Click Save → `onSubmit(values)` → host applies via adapter → modal closes.
6. Click Cancel → modal closes; no state change.
7. Click Delete (TxnEditForm only): confirm + `onDelete(id)`.

## Component mapping

- [`TxnEditForm`](../../../../../src/ui/modals/TxnEditForm.tsx) + schema in [`txnFormSchema`](../../../../../src/ui/modals).
- [`TransferPairEditForm`](../../../../../src/ui/modals/TransferPairEditForm.tsx).
- [`TransferPairPrompt`](../../../../../src/ui/modals/TransferPairPrompt.tsx).
- Modal hosts: see [project-structure.md `src/ui/modals/`](../../../../standards/project-structure.md).

## Storybook

| component              | story file                                       | variants                                                                                                                                                                   | mocks                                       |
| ---------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `TxnEditForm`          | `src/ui/modals/TxnEditForm.stories.tsx`          | edit:idle, edit:dirty, edit:invalid-amount, edit:invalid-currency, edit:submitting, edit:transfer-paired, edit:soft-deleted (Delete becomes Restore), edit:narrow-viewport | inline initial values; `fn()` for callbacks |
| `TransferPairEditForm` | `src/ui/modals/TransferPairEditForm.stories.tsx` | pair-edit:valid-paired, pair-edit:amount-mismatch, pair-edit:currency-mismatch, pair-edit:date-mismatch, pair-edit:submitting                                              | inline left/right leg fixtures              |
| `TransferPairPrompt`   | `src/ui/modals/TransferPairPrompt.stories.tsx`   | prompt:orphan-found, prompt:multiple-candidates, prompt:no-candidates, prompt:submitting                                                                                   | inline candidate list                       |

Every State-machine state has ≥ 1 variant: idle→edit:idle; dirty→edit:dirty + pair-edit:valid-paired; invalid→edit:invalid-amount + edit:invalid-currency + pair-edit:amount-mismatch + pair-edit:currency-mismatch + pair-edit:date-mismatch; submitting→edit:submitting + pair-edit:submitting + prompt:submitting; done + cancelled are transient.

Decorator: shared `.jim-root` from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx). Modals render inline (no host wrapping) inside the decorator — same pattern as existing stories.

## Back-link

- [./feature.md](./feature.md)
