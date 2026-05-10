# F17 — Soft-delete retention sweep

## Purpose

Periodic background job that hard-deletes soft-deleted txns past the retention window. Covers [FR-15](../../context.md#transactions).

## Scope

In scope:

- `runRetentionSweep({ retentionDays, now })`: iterates `transactions WHERE deleted_at IS NOT NULL AND now - deleted_at > retentionDays`, calling `transactions-adapter.hardDeleteTxn` inside a single transaction.
- Trigger: once on plugin `onload` after a 5-second delay (avoids blocking startup); also exposed as a settings button "Run retention sweep now".
- Logs counts; never surfaces a Notice unless triggered manually.

Out of scope:

- Recurring scheduler beyond on-load; deeper scheduling deferred per [OQ-05](../../context.md#open-questions).

## Acceptance criteria

1. With `retention_days = 30`, a txn whose `deleted_at` is 31 days ago is hard-deleted on next sweep.
2. A txn whose `deleted_at` is 29 days ago is preserved.
3. A txn with `deleted_at = null` is never touched.
4. Sweep runs in one `BEGIN`/`COMMIT` and bumps the `dirty` flag once.
5. Manual "Run retention sweep now" button reports `Removed N transactions`.

## Dependencies

- [F12 — transactions-adapter](../transactions-adapter/feature.md)
- [F02 — logging](../logging/feature.md)
- [F28 — settings-tab](../settings-tab/feature.md) (host for manual trigger)

## Implementation notes

- Trigger choice per [context.md — OQ-05](../../context.md#open-questions); current decision: on-load with 5 s delay. Revisit if startup time regresses.
- Transaction discipline per [code-style.md — sql.js / SQLite](../../../../standards/code-style.md#sqljs--sqlite).

## Open questions

- None. OQ-05 resolved → on-load + 5 s delay; manual trigger button retained.
