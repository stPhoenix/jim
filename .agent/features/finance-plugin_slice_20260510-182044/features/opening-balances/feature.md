# F07 — Opening balance ledger adapter

## Purpose

Per-account ordered ledger of `(date, amount, currency, note)` baselines used by balance computation. Covers [FR-21](../../context.md#accounts).

## Scope

In scope:

- Migration adding `opening_balances(id, account_id, date, amount, currency, note)` with index on `(account_id, date)`.
- CRUD: `addOpeningBalance(accountId, entry)`, `editOpeningBalance(id, patch)`, `deleteOpeningBalance(id)`, `listOpeningBalances(accountId)`.
- Sort by `date` ascending on read.
- `currency` accepts any ISO 4217 (OQ-01 resolved → any currency; defaulting to the account's `primary_currency` from F06 in the UI form).

Out of scope:

- UI (delivered by [F27](../account-mgmt-modal/feature.md)).
- FX conversion at display time (delivered by [F10](../fx-conversion/feature.md) and consumed by [F15](../balance-computation/feature.md)).

## Acceptance criteria

1. Adding two opening balances for the same account on different dates returns them sorted ascending.
2. Editing an entry updates fields and persists.
3. Deleting an entry removes it; subsequent balance computation reflects the deletion.
4. Bulk read for a non-existent account id returns `[]` (no throw).

## Dependencies

- [F06 — accounts-adapter](../accounts-adapter/feature.md).
- [F03 — persistence](../persistence/feature.md).

## Implementation notes

- Schema per [SRS §7](../../../../srs/finance-plugin.md).
- Adapter rules per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite).
- Test patterns per [code-style.md — Testing](../../../../standards/code-style.md#testing-vitest--msw).

## Open questions

- None. OQ-01 resolved → any currency.
