# Impl iteration 1 — F02 bulk-edit-modal

## Summary

Built the bulk-edit modal stack: `BulkEditModal` Obsidian host that mounts a React form, `BulkEditForm` React component with three optional fields plus paired-conflict fallback radios, and `bulkEditFormSchema` (Zod) with a refinement that demands at least one non-sentinel field. Esc/Cancel/X all route through a single cancellation guard so the parent's `onCancel` fires exactly once on close-without-submit, never on submit-success.

## Files touched

- `src/ui/modals/bulkEditFormSchema.ts` — Zod schema + inferred `BulkEditFormValues`; resolution types `BulkEditConflictResolution` / `BulkEditConflictResolutions`.
- `src/ui/modals/BulkEditForm.tsx` — React component: banner, category select, account select with inline conflict fallback, tri-state type fieldset with inline conflict fallback, schema-validated submit, busy-state Save button.
- `src/ui/modals/BulkEditModal.ts` — Obsidian Modal host; tracks `submitted` / `cancelled` flags so the optional `onCancel` fires exactly once.
- `src/ui/modals/BulkEditForm.stories.tsx` — Storybook coverage for every State-machine variant.
- `tests/unit/modals/bulkEditFormSchema.test.ts` — schema-level unit tests for sentinel rejection, target-type domain, combined-field acceptance.

## Tests added or updated

- `tests/unit/modals/bulkEditFormSchema.test.ts` — covers AC2 (rejects empty patch), AC5/AC7 (target_type domain), AC10 (schema validates before submit).

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- **`onCancel` semantics extended.** AC8 says Cancel + Esc both invoke `onCancel`. Wired the modal to also fire `onCancel` on `onClose()` when neither submit nor explicit cancel ran (covers Esc and the close-X button). The form's `onCancel` prop is now a thin delegate to the modal's `cancel()` so behaviour is identical regardless of which path the user took.
- **Type fieldset placement of the conflict block.** `ui.md` places the type-conflict block under the Type field; implemented it inside the `<fieldset>` so the warning is grouped semantically with the radios it warns about (same idiom for account inside the Field wrapper). Visually still beneath the field as drawn.

## Assumptions

- The TxnEditForm's `Field` helper is private to that file; F02 reuses the *idiom* (a `Field` helper with label + error slot) without extracting a shared component. Extracting would be out of scope without F02's `feature.md` explicitly requiring a refactor of `TxnEditForm`.
- Story variants render the form at the start of each session — Storybook's component state (sentinel defaults) is how "idle" is reached; "dirty-…"/"submitting"/etc. variants are documentary names, with the user driving the form to that state via interaction. This matches how the existing `TxnEditForm.stories.tsx` documents its variants.

## Open questions

- **F02-OQ-01** Kept the default: Income / Expense use the same `ArrowUpRight` / `ArrowDownRight` icons used by `TxnTable`.
- **F02-OQ-02** Kept the default: static modal title `Bulk edit`; the count lives in the banner only.
