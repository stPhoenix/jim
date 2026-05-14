# F12 — Tool `import_dry_run` + `DryRunReport`

## Purpose

Simulate the commit: parse CSV, apply mapping, validate every row against `csvRowSchema`, dedup-check via `computeTxnId`, probe Frankfurter reachability + tally missing `(date, currency)` pairs **without** writing to `fx_rates`, surface `newCategories` / `newAccounts`. Persists `dryrun-report.json` for the agent to inspect. Covers [`context.md#fr-12`](../../context.md), [`context.md#fr-19`](../../context.md), [`context.md#nfr-04`](../../context.md), [`context.md#nfr-08`](../../context.md).

## Scope

In scope

- Register tool `import_dry_run`, input `{ slug }`, output `DryRunReport`.
- Read `<workdir>/mapping.json`, `classifications.jsonl`, and the source CSV via existing `src/import/` primitives.
- Apply mapping, validate every row through `csvRowSchema` (existing); collect `invalidRows: { rowIndex, field, reason }[]`.
- Dedup against current DB rows via `computeTxnId`; collect `dupRows: { rowIndex, txnId, existingId }[]`.
- Tally `newCategories: string[]` — categories present in classifications that are not in DB yet.
- Tally `newAccounts: string[]` — accounts implied by mapping/csv that are not in DB.
- FX: probe Frankfurter reachability (HEAD or a single 1-day range fetch via existing `FxProvider`); report `fxBackfill: { currency, missingDates, status: 'ok' | 'pending' | 'failed' }[]`. Never write to `fx_rates`.
- Output `DryRunReport` with `totalRows`, `validRows`, `invalidRows`, `dupRows`, `newCategories`, `newAccounts`, `fxBackfill`, `warnings`.
- Write `dryrun-report.json` atomically.
- Wrap in `withMcpLog`.

Out of scope

- Any DB mutation (forbidden by FR-12).
- Any `fx_rates` write (forbidden by FR-12).
- The actual import (F13).

## Acceptance criteria

1. Workdir missing → `-32012 workdir-missing`; mapping missing/invalid → `-32011 mapping-invalid` (FR-12).
2. Never writes to `transactions`, `accounts`, or `fx_rates` — verified by a DB-spy unit test (FR-12).
3. `DryRunReport` JSON shape is stable regardless of CSV size (every field present, even if empty) (NFR-08).
4. `dryrun-report.json` written atomically (NFR-09).
5. On Frankfurter unreachable: `fxBackfill[].status === 'failed'`, plus a `warnings` entry; tool still returns successfully (FR-12; the SRS notes downstream `-32020 fx-unavailable` is for backfill failure during commit, not during dry-run).
6. `dupRows` use the live DB's existing IDs (queried via `FinanceDb`) — a row whose hash matches an existing txn is flagged with `existingId`.
7. Dry-run on a 10k-row CSV completes in < 2 s (NFR-04).
8. CSV parse failure → `-32010 csv-parse-failed` with row-level context.

## Dependencies

- F10 — mapping persisted.
- F11 — classifications persisted (categories needed for `newCategories` tally).
- F08 — CSV stack reuse (parse path).
- F05 — `writeStructured`.
- F03, F04 — auth + logging.
- Existing `src/import/`, `src/csv/`, `src/fx/` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).

## Implementation notes

- Tool at `src/mcp/tools/importDryRun.ts` per project structure.
- Reuse existing `src/import/` validation + dedup primitives rather than re-implementing — see [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md) Framework-First.
- `FxProvider` interface from [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) Data Layer; abstracted so v0 stays on Frankfurter without lock-in.
- Use `AbortController` + explicit timeout on the FX reachability probe per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Async-&-Concurrency.

## Open questions

- Whether `warnings` should be a free-form `string[]` or a structured `{ code, message }[]`. Default v0: free-form per SRS data shape.
- Whether the FX reachability probe is one HEAD or a tiny GET. Default v0: tiny GET against the latest rate for the default base — matches existing `FxProvider` surface.
