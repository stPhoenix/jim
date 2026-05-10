# F24 — Transaction edit / create / soft-delete modal

## Purpose

Single Obsidian `Modal` for creating, editing, and soft-deleting a transaction. Form fields per FR-13, Zod-validated. Covers [FR-13](../../context.md#transactions) and [FR-14](../../context.md#transactions).

## Scope

In scope:

- Obsidian `Modal` mounting React via portal.
- Editable fields: `date`, `original_amount`, `original_currency`, `category`, `description`, `account_id`, `transfer_id`, `transaction_id`. `transaction_id` field shows a warning "external bank id — change with care".
- Form-state Zod schema (separate from CSV row schema).
- Create / Edit / Soft-delete actions.
- Soft delete cascades to transfer pair when [F16 transfer-pairing](../transfer-pairing/feature.md) reports `paired`.

Out of scope:

- Bulk edit.
- Edit-pair-or-unlink prompt (delivered by [F26](../transfer-edit-flow/feature.md)).

## Acceptance criteria

1. Opening from a row pre-fills all fields from that txn.
2. Editing `category` and saving updates the row, bumps `updated_at`, closes the modal, and refreshes the table.
3. Editing `transaction_id` triggers an inline warning; saving still proceeds.
4. Submitting an invalid amount (`0`) or invalid date displays per-field validation errors and disables Save.
5. Soft delete on a `paired` transfer asks for confirmation; on confirm, both halves are soft-deleted in one transaction (delegated to [F16](../transfer-pairing/feature.md)).
6. Modal cleans up React root on close (no leaks).

## Dependencies

- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F16 — transfer-pairing](../transfer-pairing/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md) (mount point)

## Implementation notes

- Modal lifecycle and React portal usage per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns) and [code-style.md — React 18](../../../../standards/code-style.md#react-18).
- Form-state validation via Zod per [code-style.md — Zod](../../../../standards/code-style.md#zod).
- Reuse account list from [F06](../accounts-adapter/feature.md).

## Open questions

- None feature-specific.
