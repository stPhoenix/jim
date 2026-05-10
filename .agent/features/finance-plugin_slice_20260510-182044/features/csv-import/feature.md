# F13 — CSV import flow

## Purpose

End-to-end import: file picker → papaparse → Zod validation → atomic reject → dedup (strong key + fallback hash) → enrich on collision → auto-discover accounts → persist transactions. The visible Notice and progress bar live here. Covers [FR-02 / FR-05 / FR-08 / FR-09](../../context.md#import); satisfies [NFR-04](../../context.md#non-functional-requirements).

## Scope

In scope:

- "Import CSV" button in dashboard header opens an Obsidian file picker.
- papaparse with `header: true, skipEmptyLines: 'greedy'`. Synchronous parse below 50 k rows; streaming `step` callback above.
- Validation pipeline reusing [F04 csvRowSchema](../csv-schema/feature.md). Atomic reject on any failure with a per-row error report surfaced through Notice + log.
- Dedup precedence:
  1. **Strong key** — non-empty trimmed `transaction_id` exact match against existing rows ⇒ duplicate.
  2. **Fallback hash** — [F12 computeTxnId](../transactions-adapter/feature.md) collision ⇒ duplicate.
- Enrichment: when a duplicate is found, fill missing `transaction_id` / `transfer_id` on the existing row from the incoming row (other field mismatches: existing wins).
- Account auto-discovery: any new `account` value triggers `accounts-adapter.createAccount(name)`; rows resolve to that account's id.
- All inserts batched within a single sql.js `BEGIN`/`COMMIT`.
- Status bar progress indicator (`addStatusBarItem`) during import.
- Transfer pre-validation (post-dedup, pre-insert): run [F16 classifyTransfers](../transfer-pairing/feature.md) over the union of incoming + existing rows that share a `transfer_id`. If any non-orphan failure (`invalid` status with reasons `same-account` / `same-sign` / `amount-mismatch` / `date-gap` / `pair-cardinality`) is detected, the entire import is rejected with a per-pair error report (FR-33 blocking semantics, updated 2026-05-10). Orphans remain non-blocking (FR-32).

Out of scope:

- FX backfill (delivered by [F14](../fx-backfill/feature.md), invoked at the end of this flow).
- Sample CSV download ([F05](../sample-csv-download/feature.md)).

## Acceptance criteria

1. Picking a valid 1k-row CSV imports all rows; Notice reports `Imported N transactions, M new accounts`.
2. A CSV with one bad row rejects the whole import; Notice surfaces the first 5 errors and a "see log for full report" hint.
3. Importing the same file twice creates 0 new rows the second time (strong key dedup wins where present).
4. Importing a re-exported file where bank descriptions changed but `transaction_id` is unchanged creates 0 new rows (FR-IMPORT-05.1 strong key).
5. Importing a row whose `transaction_id` is empty but whose `(date,amount,currency,description,account)` matches an existing row creates 0 new rows (fallback hash).
6. On collision where existing has no `transfer_id` and incoming has one, the existing row is enriched with the incoming `transfer_id`; `updated_at` bumped.
7. Importing rows with two new account names creates two new account records via the accounts adapter.
8. 10 k rows import (excluding FX backfill time) in < 5 s on a 2020-class laptop ([NFR-04](../../context.md#non-functional-requirements)).
9. After successful import, FX backfill is invoked exactly once with the union of `(date, original_currency)` distinct pairs.
10. A CSV containing a `transfer_id` shared by two rows on the same account rejects the entire import with a per-pair error `transfer t-… : same-account`; no rows are inserted.
11. A CSV containing a `transfer_id` whose two halves' `amount_in_main` differ by 2 % rejects the entire import with reason `amount-mismatch`.
12. A CSV with one half of a `transfer_id` (the other half not yet imported and not present in DB) imports successfully — that row is flagged "orphan transfer" (non-blocking per FR-32).

## Dependencies

- [F04 — csv-schema](../csv-schema/feature.md)
- [F06 — accounts-adapter](../accounts-adapter/feature.md)
- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F16 — transfer-pairing](../transfer-pairing/feature.md) (pre-insert classification per updated FR-33)
- [F02 — logging](../logging/feature.md)
- [F19 — dashboard-shell](../dashboard-shell/feature.md) (host for the import button) — UI mount only

## Implementation notes

- CSV parsing rules per [code-style.md — CSV (papaparse)](../../../../standards/code-style.md#csv-papaparse).
- Atomic reject and per-row reporting per [SRS §5.1](../../../../srs/finance-plugin.md) and [context.md — Import](../../context.md#import).
- File picker / Notice patterns per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).
- Performance budget per [context.md — NFR-04](../../context.md#non-functional-requirements); rely on `BEGIN`/`COMMIT` batching from F03/F12.

## Open questions

- None. Resolved 2026-05-10: import blocks on non-orphan transfer validation failures (FR-33 updated). Orphans still non-blocking per FR-32.
