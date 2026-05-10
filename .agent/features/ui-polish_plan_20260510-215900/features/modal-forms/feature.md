# F08 — Modal form grammar (TxnEditForm, TransferPairEditForm, TransferPairPrompt)

## Purpose

Apply a shared form layout grammar to the three modal forms. See [context.md#fr-09](../../context.md). Today each form uses different headings, field spacing, error placement, and footer-action variants. F08 unifies them.

## Scope

In scope:

- `src/ui/modals/TxnEditForm.tsx`, `src/ui/modals/TransferPairEditForm.tsx`, `src/ui/modals/TransferPairPrompt.tsx` — adopt shared layout: `<header>` title + optional helper, `<section>` field groups, `<footer>` actions.
- `.jim-form-title`, `.jim-form-helper` (new), `.jim-form-field`, `.jim-form-label`, `.jim-form-error`, `.jim-form-actions` consume F01 tokens.
- Required-field indicator: tiny `*` after label with `color: var(--jim-color-danger)`.
- Validation error: inline under field; aria-described-by wires label/error.
- Footer actions: Cancel (`.jim-tertiary`), Save (`.jim-primary`, disabled while invalid), Delete if applicable (`.jim-danger`).
- TransferPairPrompt action buttons stay as inline cluster (already special) but adopt the `.jim-form-actions` class for spacing.

Out of scope:

- New form fields or new validation logic.
- Zod schema changes — already at boundary per [code-style.md § Zod](../../../../standards/code-style.md).
- Modal host wiring (still uses Obsidian `Modal`).

## Acceptance criteria

1. All three forms share the same outer layout: header / fields / footer; spacing values from F01 tokens. — covers FR-09.
2. Save buttons are disabled while `formState.isValid === false`. — covers FR-09.
3. Errors render via `.jim-form-error` inline under their field; `aria-describedby` links field → error id. — covers FR-09.
4. Required indicator visible on required fields; consistent across all three forms. — covers FR-09.
5. Footer cluster aligns right; gap = `var(--jim-space-1)`; border-top divider uses `var(--background-modifier-border)`. — covers FR-09.
6. Cancel always returns focus to the triggering element (modal host behaviour) — preserve existing prop. — covers FR-09.
7. `pnpm typecheck` passes; `vitest` form-schema tests untouched. — covers FR-09.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- Anchors: [context.md#fr-09](../../context.md).

## Implementation notes

- Form component layer + Zod schema location: [project-structure.md `src/ui/modals/`](../../../../standards/project-structure.md) + [code-style.md § Zod](../../../../standards/code-style.md).
- Modal portal mounting via Obsidian `Modal`: [tech-stack.md § UI Layer — Modals row](../../../../standards/tech-stack.md).
- Hooks order convention for the form components: [code-style.md § React 18](../../../../standards/code-style.md).
- Single-responsibility — do not extract a generic `<Form>` component; class-based grammar suffices: [best-practices.md § Core Principles — KISS](../../../../standards/best-practices.md).

## Open questions

- Whether to introduce a focus-trap utility for keyboard nav inside the modal. Resolution: rely on Obsidian's `Modal` focus behaviour (which already traps); add only if reviewer flags a leak.
- Whether to surface a "dirty + close" confirmation. Resolution: defer — current behaviour discards on close, acceptable for polish v1.
