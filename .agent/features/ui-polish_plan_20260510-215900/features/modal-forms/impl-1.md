# Impl iteration 1 — F08 modal-forms

## Summary

Unified form grammar across the three modal forms: header (title + helper) → fields → footer actions (Soft delete → spacer → Cancel → Save). Cancel is now tertiary; Save remains primary; Soft delete is danger. Required-field indicator (`*` in `--jim-color-danger`) added; fields wire `aria-describedby` to inline errors (`role="alert"`) and helper text. `TransferPairEditForm` ported from inline `<span>` labels to the shared `.jim-form-label` grammar with required indicators and per-field validity flags. `TransferPairPrompt` adopts `.jim-form-title` + `.jim-form-helper` and uses `.jim-form-actions` for its button cluster.

## Files touched

- `src/ui/modals/TxnEditForm.tsx` — extracted `Field` helper with `useId`-based field/error/helper IDs; required + aria flags; Cancel → tertiary; helper text under title; spacer for footer alignment.
- `src/ui/modals/TransferPairEditForm.tsx` — `.jim-form-label`, `*` required indicator, aria-invalid, inline error for non-positive amount.
- `src/ui/modals/TransferPairPrompt.tsx` — `.jim-form-title` + `.jim-form-helper`; cluster wrapped in `.jim-form-actions`.
- `src/styles.css` — `.jim-form-helper`, `.jim-form-required`, `.jim-form-actions-spacer`; tokenised gaps in `.jim-form-actions`.
- 3 story files refreshed (`TxnEditForm`, `TransferPairEditForm`, `TransferPairPrompt`) with idle / invalid / mismatch / narrow-viewport variants.

## Tests added or updated

- None — schema/validation logic unchanged; `txnFormSchema.test.ts` still covers it.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- `Field` helper lives inline in `TxnEditForm.tsx` (single-file colocation). Pair edit form has parallel labels but does not extract its own helper because pair-edit-specific quirks (amount positivity message) don't justify abstraction (KISS).

## Assumptions

- `useId()` IDs are stable enough for SSR-less Storybook + Obsidian Modal hosts.
- The "auto-focus first field" requirement from F08 ui.md is satisfied by Obsidian's `Modal` focus behaviour. No explicit `autoFocus` added to first input.

## Open questions

- Whether the form actions footer should wrap on narrow viewports. Currently `flex-wrap: nowrap`; sidebar width may overflow if labels are long. Defer — narrow modal width is bounded by Obsidian modal min-width.
