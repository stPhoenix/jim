# F12 — Transactions adapter

## Purpose

CRUD for the `transactions` table plus the deterministic `id` (dedup hash) computation. Enforces immutability of `original_amount` / `original_currency` and the sign convention. Covers [FR-10 / FR-11 / FR-12 / FR-14](../../context.md#transactions); contributes to [NFR-13](../../context.md#non-functional-requirements).

## Scope

In scope:

- Migration adding `transactions` per [SRS §7](../../../../srs/finance-plugin.md), including indexes on `date`, `account_id`, `category`, `deleted_at`, `transfer_id`, and partial unique on `transaction_id`.
- `computeTxnId(row)` = stable hash of `(date, original_amount, original_currency, description, account_id)` (used as primary key).
- `insertTxn(row)`, `updateTxn(id, patch)`, `softDeleteTxn(id)`, `restoreTxn(id)`, `hardDeleteTxn(id)`, `getTxn(id)`, `listTxns(filters)`.
- All writes bump `updated_at`. Soft delete sets `deleted_at`.
- Updates explicitly forbid mutation of `original_amount` / `original_currency` at the adapter level.
- Sign convention: `insertTxn` rejects rows where `original_amount === 0` (validation happens in [F04](../csv-schema/feature.md), but adapter double-checks invariants).
- Vitest in-memory suite.

Out of scope:

- Dedup decision (delivered by [F13](../csv-import/feature.md), which uses `computeTxnId` and the partial unique index).
- Edit UI (delivered by [F24](../txn-edit-modal/feature.md)).
- Filter resolution (the adapter accepts a narrow `filters` shape from F23/F19).

## Acceptance criteria

1. `insertTxn` writes row, returns the row, and the `id` matches `computeTxnId` output.
2. `updateTxn(id, { category: 'X' })` updates `category` and bumps `updated_at`.
3. `updateTxn(id, { original_amount: 1 })` throws — adapter rejects mutation of immutable fields.
4. `softDeleteTxn(id)` sets `deleted_at`; row still returned by `getTxn`; `listTxns({ includeDeleted: false })` excludes it.
5. `restoreTxn(id)` clears `deleted_at`.
6. `hardDeleteTxn(id)` removes the row.
7. Inserting a row with the same `(date, amount, currency, description, account_id)` produces the same `id`; a second insert is idempotent or rejected per call site (the dedup decision is F13's; the adapter exposes both behaviours).
8. Pure-logic Vitest coverage ≥ 80 % for `computeTxnId`.

## Dependencies

- [F03 — persistence](../persistence/feature.md).
- [F06 — accounts-adapter](../accounts-adapter/feature.md) (`account_id` FK).

## Implementation notes

- Schema per [SRS §7](../../../../srs/finance-plugin.md) and [context.md — Transactions](../../context.md#transactions).
- Adapter rules per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite).
- Hash construction must be stable — encoding rules align with [code-style.md — TypeScript](../../../../standards/code-style.md#typescript) (no implicit coercion).
- Test conventions per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).

## Open questions

- None feature-specific.
