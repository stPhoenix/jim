# F26 — Transfer edit-pair-or-unlink flow

## Purpose

When the user edits one half of a paired transfer, prompt them to either edit both halves together or unlink the pair (clears `transfer_id` on both halves) and edit only the selected row. Covers [FR-37](../../context.md#transfers).

## Scope

In scope:

- Prompt modal launched before [F24 txn-edit-modal](../txn-edit-modal/feature.md) when entry point is a paired-half row.
- Two actions: "Edit pair together" (default) — opens edit modal showing both halves with synchronised amount / date / category fields; "Unlink and edit only this row" — clears `transfer_id` on both halves in one transaction, then opens the standard edit modal for the selected row.
- "Cancel" returns to dashboard with no changes.

Out of scope:

- Editing transfers from the main txn table (handled by F23 → F26 hop).
- Soft-delete cascade (delivered by [F16](../transfer-pairing/feature.md), invoked by F24 confirm dialog).

## Acceptance criteria

1. Clicking a paired-half row opens the prompt modal first; the standard edit modal does not open until the user chooses.
2. "Edit pair together" opens a paired form: both halves' amount/date/category/description editable; saving validates against [F16](../transfer-pairing/feature.md) rules before persisting both halves in one transaction.
3. "Unlink and edit only this row" clears `transfer_id` on both halves atomically, then opens the standard single-row edit modal for the selected row.
4. Cancel closes the prompt with no DB change.

## Dependencies

- [F16 — transfer-pairing](../transfer-pairing/feature.md)
- [F24 — txn-edit-modal](../txn-edit-modal/feature.md)

## Implementation notes

- Prompt modal hosting and lifecycle per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).
- Atomic two-row update via `BEGIN`/`COMMIT` per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite).

## Open questions

- None feature-specific.
