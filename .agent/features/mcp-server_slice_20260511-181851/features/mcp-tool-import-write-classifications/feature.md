# F11 — Tool `import_write_classifications`

## Purpose

Append a batch of per-row category assignments to `classifications.jsonl`, validate every `category` against the union `allowedCategories ∪ categories_existing()`, upsert by `rowIndex` (last-write-wins), and durably persist before acknowledging. Covers [`context.md#fr-11`](../../context.md), [`context.md#fr-19`](../../context.md), [`context.md#nfr-09`](../../context.md).

## Scope

In scope

- Register tool `import_write_classifications`, input `{ slug: string, items: Classification[], allowedCategories?: string[] }`, output `{ ok: true, written: number, totalRecorded: number }`.
- `Classification` Zod schema: `rowIndex: number (int, ≥0)`, `category: string`, `confidence?: number (0..1)`.
- Compute validation universe: `allowedCategories ∪ categories_existing()`; passing `allowedCategories = []` means universe is just `categories_existing()`.
- Reject whole batch on first unknown category with `-32017 unknown-category`, `data.details.rows: [{ rowIndex, category }]` listing all offenders in the batch.
- Upsert semantics: read existing `classifications.jsonl`, build `Map<rowIndex, Classification>`, apply batch, re-serialize. (See OQ below for streaming variant.)
- Durable: write via F05's `writeStructured` (temp + rename + fsync).
- `totalRecorded` is the size of the upsert map after merge; `written` is the number of items in the current batch that landed (after upsert dedup within the batch — last item per `rowIndex` wins inside a single call too).
- Bump `state.md updatedAt`; set `classifyCursor` if the caller passes the running cursor (optional refinement — see OQ).

Out of scope

- Streaming append for very large batches (default v0: read-merge-write each call; revisit if files grow large).
- Per-row partial accept (the SRS specifies whole-batch reject).

## Acceptance criteria

1. Every `item.category` must be in `allowedCategories ∪ categories_existing()`; any miss rejects the whole batch with `-32017 unknown-category` and `data.details.rows` listing the offending `rowIndex` + `category` pairs (FR-11).
2. Upsert by `rowIndex`: a second batch covering the same `rowIndex` replaces the prior value (FR-11).
3. `written` reflects current-batch deduped size; `totalRecorded` reflects the resulting file size in row count (FR-11).
4. File is fsynced (or platform equivalent) before ack — a test using a fake VFS asserts the `fsync` call lands before the response (FR-11, NFR-09).
5. Missing workdir → `-32012 workdir-missing`.
6. Invalid `Classification` shape (e.g., `rowIndex` negative, `confidence` out of range) → `-32602 invalid-input` with Zod path details.
7. Empty `items` array → returns `{ ok: true, written: 0, totalRecorded: <existing> }` without touching the file.

## Dependencies

- F07 — `categories_existing()` for the validation universe.
- F09 — workdir exists.
- F05 — `writeStructured`, `readState`/`writeState`.
- F03, F04 — auth + logging.

## Implementation notes

- Tool at `src/mcp/tools/importClassifications.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- JSONL parsing: line-per-row, JSON.parse each; reject on parse failure with `csv-parse-failed`-equivalent error (`-32010` — repurposable, or open a fresh code in future). For v0, treat as `-32602 invalid-input` since this is structured input, not CSV.
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): no custom streaming abstractions in v0; read+merge+write is simpler and small-file-safe.
- Logging emits row counts only at `debug` level (no `category` content above `debug` — NFR-10).

## Open questions

- Whether `import_write_classifications` should also accept an optional `cursor: { row, total }` and forward it into `state.md classifyCursor`. Default v0: no — the agent owns `state.md` for markdown content; Jim does not write to `state.md` from this tool beyond `updatedAt`. Revisit if resume becomes brittle.
- Streaming append optimisation for very large classification sets (>50k rows). Default v0: read-merge-write each call; benchmark in F17 smoke test on 10k rows.
