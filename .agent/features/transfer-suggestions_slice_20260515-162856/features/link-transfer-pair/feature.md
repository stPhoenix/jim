# F04 — Link transfer-pair action

## Purpose

Provide a single, transactional helper `linkTransferPair(a, b)` that promotes a candidate pair into an actual paired transfer by writing a fresh UUID `transfer_id` to both rows, bumping `updated_at`, persisting via the existing transactions adapter, and emitting a user-visible `Notice`. Consumed by the UI's `[Link]` button (F05) and by the alternates panel (F06). Backs [FR-TS-09](../../context.md#linking) and [FR-TS-10](../../context.md#linking).

## Scope

In scope:

- New helper `linkTransferPair(a, b, deps)` in `src/transfers/transferPairOps.ts` (extend the existing file rather than adding a new module).
- Use [src/util/randomId.ts](../../../../../src/util/randomId.ts) for the UUID v4. **Note**: SRS [§13](../../../../srs/transfer-suggestions.md) references `src/util/secure-random-id` — the actual helper lives at `src/util/randomId.ts`. Adopt the actual path; flag as documentation drift in Open questions.
- Wrap both row updates in a single `BEGIN`/`COMMIT` per sql.js standards.
- Update both rows: set `transfer_id`, bump `updated_at`. Persist through the existing `transactionsAdapter` so the debounced flush comes for free.
- Emit `Notice`: `"Linked transfer: <amount> <currency> · <from account> → <to account>"`. `<amount>` is `original_amount` of the outflow (absolute, formatted), `<currency>` its currency code.
- After commit, call F03's `recompute()` to refresh the candidate list and remove `a`, `b` from suggestions (also call `forgetPair(pairKey(a, b))` to drop any stale skip entry).

Out of scope:

- The UI button (owned by F05).
- The unlink path — already exists per FR-TRANSFER-09 (parent SRS).
- Bulk-link of multiple pairs (out of scope of this SRS — see §2 Out of scope).
- Any mutation of `original_amount`, `original_currency`, `description`, `category`, `account_id`, `transaction_id`, `date`, `created_at`, or `deleted_at` on either txn.

## Acceptance criteria

1. Calling `linkTransferPair(a, b)` writes a freshly-generated UUID v4 to both `a.transfer_id` and `b.transfer_id` and bumps both `updated_at` timestamps. Traces to [FR-TS-09](../../context.md#linking).
2. The two row updates are committed atomically — if either write fails, neither row ends up with a `transfer_id`. Traces to [FR-TS-09](../../context.md#linking) (`BEGIN`/`COMMIT` requirement).
3. After link, both rows are excluded from income / expense aggregations on the next dashboard render (because they now carry `transfer_id`, satisfying existing FR-TRANSFER-06). Traces to [FR-TS-09](../../context.md#linking) bullet 5.
4. After link, `linkTransferPair` invokes F03's `recompute()` so the pair drops out of `useTransferSuggestionsStore(s => s.candidates)` on the next selector read. Traces to [FR-TS-09](../../context.md#linking) bullet 3.
5. After link, a `Notice` with the prescribed format is shown. Traces to [FR-TS-09](../../context.md#linking) bullet 4.
6. The link helper does NOT modify `original_amount`, `original_currency`, `description`, `category`, `account_id`, `transaction_id`, `date`, `created_at`, or `deleted_at`. Traces to [FR-TS-10](../../context.md#linking).
7. Unlinking the pair via the existing FR-TRANSFER-09 flow restores both rows to candidates if the heuristic still matches (verification owned by F03; F04 simply does not block this path). Traces to [FR-TS-11](../../context.md#linking).
8. Unit + integration test covering happy path, failed write rollback, and `Notice` payload format.

## Dependencies

- Depends on [F03 suggestion-store](../suggestion-store/feature.md) for the `recompute()` and `forgetPair` actions.
- Reuses [src/transactions/transactionsAdapter.ts](../../../../../src/transactions/transactionsAdapter.ts) (likely the existing `bulkUpdate` path or a new typed wrapper).
- Reuses [src/util/randomId.ts](../../../../../src/util/randomId.ts) for UUID v4.
- Will be consumed by [F05 suggested-transfers-panel](../suggested-transfers-panel/feature.md) and [F06 pick-other-alternates](../pick-other-alternates/feature.md).
- Context anchors:
  - [Linking](../../context.md#linking) — FR-TS-09, FR-TS-10, FR-TS-11.

## Implementation notes

- Helper placement extends the existing module per [project-structure.md › src/transfers](../../../../standards/project-structure.md).
- Transactional write pattern (single `BEGIN`/`COMMIT`, prepared statements freed in `finally`): [code-style.md › sql.js / SQLite](../../../../standards/code-style.md).
- Adapter layering — UI never invokes `db.run` directly; the link helper goes through the existing [src/transactions/transactionsAdapter.ts](../../../../../src/transactions/transactionsAdapter.ts): [code-style.md › Imports & Module Boundaries](../../../../standards/code-style.md).
- Error handling: typed `Result<T, E>` from boundary, log at `error` on rollback per [code-style.md › Error Handling](../../../../standards/code-style.md) and [src/types](../../../../../src/types/).
- `Notice` user-visible per [code-style.md › Obsidian Plugin Patterns](../../../../standards/code-style.md).
- Date / amount formatting uses [src/format](../../../../../src/format/) per [tech-stack.md › UI Layer](../../../../standards/tech-stack.md).
- Tests under `tests/unit/transfers/` mirror tree per [project-structure.md › tests/](../../../../standards/project-structure.md).
- KISS / Framework First — reuse the existing `bulkUpdate` path rather than hand-rolling a new SQL path: [best-practices.md › Core Principles](../../../../standards/best-practices.md).

## Open questions

- Documentation drift: SRS §13 names `src/util/secure-random-id`; the actual file is [src/util/randomId.ts](../../../../../src/util/randomId.ts). Confirm naming intent — recommend updating SRS to match code rather than renaming the file.
- Should `linkTransferPair` also accept an optional `source: 'suggestion' | 'manual'` flag for telemetry / logging? Defer; not required by SRS.
- If the user's main currency changed since both rows' `amount_in_main` were stored, the `Notice` will show stale numbers. Recommend formatting from current `original_amount` + `original_currency` of the outflow, not stored main-amount. Confirm.
