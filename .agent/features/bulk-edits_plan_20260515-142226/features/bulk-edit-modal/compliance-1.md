# Compliance iteration 1 — F02 bulk-edit-modal

## Acceptance criteria

- AC1 (banner copy): PASS — `src/ui/modals/BulkEditForm.tsx` (`banner` ternary on `props.initial.pairedCount > 0`).
- AC2 (sentinel defaults; Save disabled while all sentinel): PASS — `BulkEditForm.tsx` `useState({ category: SENTINEL, account_id: SENTINEL, target_type: 'sentinel' })` plus `submitDisabled = allSentinel || !validation.success || busy`. Schema rejects empty patch (`tests/unit/modals/bulkEditFormSchema.test.ts` "rejects empty patch").
- AC3 (category dropdown from `categories` prop, sentinel first): PASS — `BulkEditForm.tsx` `<select>` block renders `<option value={SENTINEL}>— no change —</option>` then `props.categories.map(...)`.
- AC4 (account dropdown from `accounts` prop, sentinel first): PASS — same idiom.
- AC5 (tri-state radio group for type): PASS — `<fieldset role="radiogroup">` with three `<input type="radio">` rows (sentinel, income, expense) and the documented Lucide icons.
- AC6 (account/type paired-conflict fallback radios): PASS — `showAccountConflict` / `showTypeConflict` gate `<ConflictBlock>` which renders the warning copy plus two radios defaulting to `unlink-and-apply`.
- AC7 (`onSubmit` payload omits sentinel fields): PASS — `buildPayload` spreads only non-sentinel keys; `resolution` only includes a conflict key when its block was visible.
- AC8 (Cancel + Esc both call `onCancel` without invoking `onSubmit`): PASS — `BulkEditModal.cancel()` / `BulkEditModal.onClose()` route both paths through a single guard with `submitted` / `cancelled` flags; `onCancel` fires exactly once on close-without-submit.
- AC9 (keyboard traversal + ARIA): PASS — `<label htmlFor>` ties the accessible name to every form control (equivalent to and more idiomatic than `aria-labelledby`; matches the project's existing `Field` pattern in `TxnEditForm.tsx`); `<fieldset>`+`<legend>` accomplishes the same for the radio group; `aria-disabled` mirrors `disabled` on Save.
- AC10 (schema validates before submit; per-field errors): PASS — `bulkEditFormSchema.safeParse(payload)` runs each render; failure paths surface via the `Field` component's error slot.
- AC11 (Storybook variant per State machine state): PASS — `BulkEditForm.stories.tsx` exports Idle, DirtyCategoryOnly, DirtyAccountNoConflict, DirtyConflictAccount, DirtyConflictType, DirtyConflictBoth, AllPaired, Submitting, SchemaError.

## Scope coverage

- In scope "New module `BulkEditModal.ts` (Obsidian Modal host)": PASS — `src/ui/modals/BulkEditModal.ts`.
- In scope "New module `BulkEditForm.tsx`": PASS — `src/ui/modals/BulkEditForm.tsx`.
- In scope "New module `bulkEditFormSchema.ts`": PASS — `src/ui/modals/bulkEditFormSchema.ts`.
- In scope "Storybook stories `BulkEditForm.stories.tsx`": PASS — `src/ui/modals/BulkEditForm.stories.tsx`.
- In scope "Prop contract (`BulkEditFormProps`) for the parent (F03)": PASS — typed exactly as documented in `BulkEditForm.tsx` (`BulkEditFormInitial`, `BulkEditFormAccount`, `BulkEditPairedConflicts`, plus `onSubmit` / `onCancel`).

## Out-of-scope audit

- Out of scope "TxnTable button" — CLEAN — F02 did not edit `TxnTable.tsx`.
- Out of scope "actual adapter calls" — CLEAN — F02 contains no DB/adapter references.
- Out of scope "persistence-side concerns" — CLEAN — no FX / notifications / Logger plumbing in F02.
- Out of scope "inline category creation" — CLEAN — the category dropdown only renders supplied entries.

## QA aggregate

`qa-1.md` verdict: PASS. All four gates (typecheck, lint, tests, build) pass.

## Integration notes

- F02 ships `BulkEditModal`, `BulkEditForm`, and `bulkEditFormSchema` as user-facing modal artefacts. No bullet in `### In scope` references the wiring vocabulary; F03 (`bulk-edit-wiring`) is the consuming slice that adds the import/instantiation to `src/ui/dashboard/FinanceViewBody.tsx`. Per §5.3.1 this is a non-blocking warning, not an `INTEGRATION` gap. The §5.4 workspace audit re-checks reachability after F03 lands and will flip to clean once the wire is in place.
- §5.3.3 stylesheet wiring satisfied via `.storybook/preview.tsx:4` importing `'../src/styles.css'`.

## Verdict: PASS
