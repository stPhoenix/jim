# F02 — Bulk-edit modal + React form

## Purpose

Provide the user-facing form that drives bulk edit. An Obsidian `Modal` hosts a React component with three optional fields (category, account, transaction type), a "Editing N transactions (M paired)" banner, the fallback prompt for paired-row conflicts ("Unlink affected pairs and apply" / "Skip these rows"), and a Save-disabled-while-empty rule. Covers [FR-02](../../context.md#functional-requirements), [FR-03](../../context.md#functional-requirements), [FR-04](../../context.md#functional-requirements), the UI half of [FR-05](../../context.md#functional-requirements), [FR-06](../../context.md#functional-requirements), the UI half of [FR-10](../../context.md#functional-requirements), [FR-11](../../context.md#functional-requirements), [FR-14](../../context.md#functional-requirements).

## Scope

In scope. (All new modules sit under the modals folder; the parent slice F03 consumes them inside `FinanceViewBody`.)
- New module `BulkEditModal.ts` — thin Obsidian `Modal` host, mirroring the existing `TxnEditModal` pattern.
- New module `BulkEditForm.tsx` — the React form component.
- New module `bulkEditFormSchema.ts` — Zod schema describing the form values (`category?: string`, `account_id?: string`, `target_type?: 'income' | 'expense'`), with refinement: at least one field must be set when `parse()` succeeds (drives [FR-06](../../context.md#functional-requirements)).
- Storybook stories `BulkEditForm.stories.tsx` covering every variant listed in the design doc for this slice.
- Prop contract (`BulkEditFormProps`) that the parent (F03) will fill in — type shape only; the consuming slice is [F03](../bulk-edit-wiring/feature.md):
  - `initial: { count: number; pairedCount: number }`
  - `categories: readonly string[]` (sourced from `CategoriesAdapter.list()` upstream)
  - `accounts: readonly { id: string; name: string }[]` (non-archived only)
  - `pairedConflictsByField: { account: boolean; type: boolean }` — used to decide whether the fallback prompt renders for which field
  - `onSubmit(values, conflictResolution): Promise<void> | void`
  - `onCancel(): void`

Out of scope:
- The TxnTable button (lives in F03 with the `TxnTable.tsx` edit).
- The actual adapter calls (lives in F03).
- Persistence-side concerns (transactions, FX, notifications).
- Inline category creation (deferred per [OQ-02](../../context.md#open-questions)).

## Acceptance criteria

1. Opening the modal with `count = 5`, `pairedCount = 0` shows the banner text `"Editing 5 transactions"`. With `pairedCount = 2`, banner reads `"Editing 5 transactions (2 in paired transfers)"`. _(traces [FR-11](../../context.md#functional-requirements))_
2. Each of the three fields defaults to a sentinel "— no change —" option. Submit button is disabled while all three are sentinels. _(traces [FR-06](../../context.md#functional-requirements))_
3. Category dropdown is populated from the `categories` prop and includes the sentinel option as the first entry. _(traces [FR-03](../../context.md#functional-requirements))_
4. Account dropdown is populated from the `accounts` prop and includes the sentinel option as the first entry. _(traces [FR-04](../../context.md#functional-requirements))_
5. Transaction-type field renders as a tri-state radio group: `— no change —` (default), `Income`, `Expense`. _(traces [FR-05](../../context.md#functional-requirements))_
6. When `pairedConflictsByField.account` is true and the user picks a non-sentinel account, the modal renders a yellow warning block below the field with two radio buttons: "Unlink affected pairs and apply" (default) and "Skip these rows". Same rule for `type`. _(traces [FR-10](../../context.md#functional-requirements))_
7. Submitting calls `onSubmit({category?, account_id?, target_type?}, {accountConflictResolution?, typeConflictResolution?})` with only the non-sentinel fields populated. _(traces [FR-02](../../context.md#functional-requirements))_
8. Cancel button + Esc key both call `onCancel()` without invoking `onSubmit`. _(traces [FR-14](../../context.md#functional-requirements))_
9. Form is keyboard-traversable: Tab moves through banner → category → account → type → fallback radios → Cancel → Save. Each field has an `aria-labelledby` referencing its label. Save button has `aria-disabled` synchronised with disabled state. _(traces [NFR-02](../../context.md#non-functional-requirements))_
10. Values flow through `bulkEditFormSchema.safeParse` before `onSubmit`; failure surfaces a per-field error via the same `Field` pattern used in [TxnEditForm.tsx](../../../../../src/ui/modals/TxnEditForm.tsx). _(traces [NFR-05](../../context.md#non-functional-requirements))_
11. Storybook coverage: every state listed in `ui.md` State machine is represented as a story variant. _(traces [NFR-04](../../context.md#non-functional-requirements))_

## Dependencies

- [F01 — bulk-apply-primitive](../bulk-apply-primitive/feature.md) — supplies the patch + conflict types this form's `onSubmit` payload mirrors.

Linked context: [../../context.md](../../context.md) (FR-02..06, FR-10, FR-11, FR-14, NFR-02, NFR-03, NFR-05).

## Implementation notes

- Mirror the Obsidian-modal pattern from existing [`src/ui/modals/TxnEditModal.ts`](../../../../../src/ui/modals/TxnEditModal.ts) and form-shell pattern from [`src/ui/modals/TxnEditForm.tsx`](../../../../../src/ui/modals/TxnEditForm.tsx) — same `Field` helper, same `Zod`-via-`safeParse` plumbing. Adhere to the [React 18 section in code-style.md](../../../../standards/code-style.md).
- Tailwind class scoping under `.jim-root` per the [Styling section in code-style.md](../../../../standards/code-style.md).
- Form values type is `z.infer<typeof bulkEditFormSchema>`; do not declare it twice (rule from [code-style.md "Zod"](../../../../standards/code-style.md)).
- The radio-group implementation should be a plain HTML `<fieldset role="radiogroup">` — no new dependency. Lucide icons (`Check`, `AlertTriangle`) for the fallback block — already a project dependency per [tech-stack.md](../../../../standards/tech-stack.md).
- Stories follow project convention (`src/ui/widgets/CategoriesPanel.stories.tsx` etc.). Decorator: `.jim-root` wrapper. Mocks: provide a `mockCategories` and `mockAccounts` fixture inline; reuse `src/testing/fixtures.ts` factories where applicable per [project-structure.md](../../../../standards/project-structure.md).

## Open questions

- **F02-OQ-01** Should the "Income/Expense" radios show the same up-right / down-right arrows used in the TxnTable direction column (`ArrowUpRight` / `ArrowDownRight`)? Proposed default: yes — visual continuity with the table the user just selected from.
- **F02-OQ-02** Should the modal title be a static `"Bulk edit"` or include the count (`"Bulk edit (5)"`)? The banner already shows the count; static title keeps the layout calm. Proposed default: static title, count in banner only.
