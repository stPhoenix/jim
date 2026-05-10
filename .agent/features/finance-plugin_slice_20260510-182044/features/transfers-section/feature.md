# F25 — Dashboard transfers section

## Purpose

Sortable table dedicated to transfers (paired, orphan, invalid). Lives under the main txn table in the dashboard. Covers [FR-36](../../context.md#transfers).

## Scope

In scope:

- Table columns: date, from-account, to-account, original amount, original currency, amount in main, status (`paired` / `orphan` / `invalid`).
- Sortable on date / from / to / status.
- Driven by `classifyTransfers` from [F16](../transfer-pairing/feature.md).
- Status badge styling matches main table.
- Row click on a paired transfer opens the edit-pair flow ([F26](../transfer-edit-flow/feature.md)).

Out of scope:

- Cross-section linking beyond row click (no separate filters in v1, pending [OQ-06](../../context.md#open-questions)).

## Acceptance criteria

1. With one paired and one orphan transfer in scope, the section shows two rows with correct statuses.
2. From-account is the negative-side account; to-account is the positive-side account.
3. Sorting by status groups rows by `paired` / `orphan` / `invalid`.
4. Clicking a paired row opens the edit-pair flow.
5. Empty state renders an unobtrusive "No transfers in current range" message.

## Dependencies

- [F10 — fx-conversion](../fx-conversion/feature.md)
- [F16 — transfer-pairing](../transfer-pairing/feature.md)
- [F18 — locale-formatting](../locale-formatting/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md)

## Implementation notes

- Reuse the windowing helper from [F23](../txn-table/feature.md) if row count grows.
- Status badge tokens via `chartTheme` (consistent with pies / cashflow).

## Open questions

- None. OQ-06 resolved → transfers section always shows transfers regardless of `accounts[]` filter scope (pies / cashflow handle the conditional exclusion).
