# F13 — Tool `import_commit` + `ImportResult` + serialization

## Purpose

Confirmation-gated tool that runs the existing `src/import/` pipeline through `FinanceDb` inside one SQL transaction, writes missing FX rates during the import, surfaces partial-FX-failure status, and serializes commits per-server to prevent dedup races. Emits `mcp.import.commit` log with counts. Covers [`context.md#fr-13`](../../context.md), [`context.md#fr-19`](../../context.md), [`context.md#fr-20`](../../context.md), [`context.md#fr-23`](../../context.md), [`context.md#nfr-05`](../../context.md).

## Scope

In scope

- Register tool `import_commit` with MCP confirmation gate (the SDK's `confirmation: 'yes'` analogue), input `{ slug }`, output `ImportResult`.
- In-flight queue (FIFO):
  - At most one commit running at any time per server.
  - Second call against the **same** slug while another is in flight → reject with `-32013 phase-mismatch`.
  - Second call against a **different** slug → queue and run after current finishes.
- Run the import inside one SQL transaction via existing `FinanceDb` API (`BEGIN` / `COMMIT`, rollback on failure).
- Reuse `src/import/` pipeline orchestration (validate → dedup → insert → backfill FX).
- FX backfill writes missing `(date, currency)` rates via Frankfurter into `fx_rates`. On partial failure, the inserts still commit; `ImportResult.fxBackfillStatus` reflects `'partial' | 'failed'`.
- Output `ImportResult`: `{ inserted, skipped, failed, fxBackfillStatus: 'ok' | 'partial' | 'failed', durationMs }`.
- Write `result.json` atomically to the workdir.
- Emit `mcp.import.commit { slug, inserted, skipped, failed, durationMs }` log event.
- Update `state.md` to `phase: commit` on entry and `phase: done` on success; on failure write `lastError` + `phase: error`.

Out of scope

- Confirmation UI on the host (MCP host owns the prompt).
- Resuming a partial commit (the SQL transaction is all-or-nothing; partial commits cannot exist).

## Acceptance criteria

1. Tool is registered as confirmation-gated; an unconfirmed call returns a confirmation-required response per the SDK (FR-13).
2. Runs inside one SQL transaction; on any error the transaction rolls back and no rows are inserted (FR-13).
3. Same-slug concurrent call → `-32013 phase-mismatch` with `data.details.inFlightSlug` (FR-13, FR-23).
4. Different-slug concurrent call → queues; both eventually run; FIFO order verified by a test with two artificial commits (FR-23).
5. Frankfurter unreachable during backfill → row inserts still commit; `fxBackfillStatus === 'failed'` (or `'partial'` if some rates landed) (FR-13).
6. Emits `mcp.import.commit { slug, inserted, skipped, failed, durationMs }` exactly once on success (FR-20).
7. `result.json` written atomically (NFR-09 via F05).
8. Commit on 10k-row CSV completes in < 5 s excluding FX backfill (NFR-05).
9. On rollback: `state.md` is updated with `phase: error` + `lastError`; `result.json` is not written.
10. Workdir missing → `-32012 workdir-missing`; mapping missing → `-32011 mapping-invalid`; CSV parse failure → `-32010 csv-parse-failed`; DB write failure → `-32014 db-flush-failed`; FX provider hard failure during commit → `fxBackfillStatus: 'failed'` (not a tool-level error per SRS).

## Dependencies

- F12 — dry-run pipeline shares parse/validate code; F13 reuses the same orchestration.
- F05 — `writeStructured`, `writeState`.
- F03, F04 — auth + logging.
- Existing `src/import/`, `src/db/` (`FinanceDb`), `src/fx/` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).

## Implementation notes

- Tool at `src/mcp/tools/importCommit.ts` per project structure.
- Single-in-flight serializer: small in-module `Mutex`/`Queue` keyed by slug. Reuse the project's `debounce`/queue util in `src/util/` if a queue primitive already exists; otherwise add a minimal `mcpCommitQueue` next to the tool.
- Transactional discipline per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) sql.js section (single `BEGIN` / `COMMIT`, statements freed in `finally`).
- FX backfill batching per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Async-&-Concurrency (explicit FIFO queue).
- `FinanceDb` flush coexistence (FR-23): the import opens the same DB handle and runs inside the established flush discipline — see [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) Data Layer.

## Open questions

- Whether confirmation gating exposes a custom prompt string to the host. Default v0: rely on SDK default ("Commit X transactions to Jim?"); tune later.
- Behaviour if confirmation is granted but the user has since edited the CSV / mapping. Default v0: re-validate at commit start; on mismatch, surface a fresh `dryrun-report.json` and reject `-32011 mapping-invalid` with a stale-input hint.
