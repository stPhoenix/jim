# Jim CSV import — overview

You are driving a Jim transaction CSV import via the Jim MCP server. Work through the phases below in order. Progress persists in the workdir, so the import resumes cleanly across sessions.

## Phases & per-phase fetch

For details on each phase, call `get_instructions({ name: '<slice>' })`.

| Phase              | Slice                   |
| ------------------ | ----------------------- |
| `init`             | `import_phase_init`     |
| `inspect`          | `import_phase_inspect`  |
| `map`              | `import_phase_map`      |
| `classify`         | `import_phase_classify` |
| `dryrun`, `review` | `import_phase_verify`   |
| `commit`, `done`   | `import_phase_finish`   |

Heal a broken CSV → `import_healing`. Error code dictionary → `import_errors`.

## Workdir layout

All scratchpad files live under `<vault>/jim/imports/<slug>/`.

### `state.md` — resume anchor (server-maintained)

Two parts: metadata bullet list above a phase-history table. MCP tools update it on every phase transition; you read it via `import_get_state`. **Never hand-edit.**

```
# Import state — <slug>

- jimApiVersion: 1.2
- slug: <slug>
- csvPath: <path>
- workdir: jim/imports/<slug>
- startedAt: <ISO>
- updatedAt: <ISO>
- classifyCursor: row N, total M   ← present only during classify
- lastError: <single-line msg>     ← present only after a failure

## Phases

| phase    | status | note          | updatedAt                |
|----------|--------|---------------|--------------------------|
| init     | done   |               | 2026-05-11T18:30:42.000Z |
| inspect  | done   | fmt dd/MM/yyyy| 2026-05-11T18:31:10.000Z |
| classify | active | batch 1/4     | 2026-05-11T18:35:00.000Z |
```

- `phase` ∈ `init | inspect | map | classify | dryrun | review | commit | done | error`
- `status` ∈ `active | done | failed`. Exactly one row is `active` at a time.
- `note` is a short hint per phase (cursor progress, chosen format). Optional.

### `decisions.md` — server-maintained audit log

Every state-mutating tool appends one line in the shape `- <ISO> — <phase> — <event>`. Events you'll see:

- `created workdir, slug=<slug>, csvPath=<path>` — written when the workdir is created.
- `done: <summary>` — written after each successful phase advance (e.g. `map — done: amountSign=invert, dateFormat=dd/MM/yyyy`).
- `failed: <code> <reason>` — written when a tool throws (e.g. `map — failed: -32011 mapping-invalid`).
- `heal-done: <toolName>` — written after a `csv_*` heal succeeds.
- `heal-regressed: <details>` — written when a heal regresses an earlier phase (e.g. `csv_drop_columns` invalidating mapping).
- `enter: import_commit` / `done: inserted=N, ...` — written by `import_commit`.

You may read `decisions.md` for context. **Do not write to it** — the server owns the file.

### `plan.md` — phase-3 mapping plan (you write once)

```
# Import plan — <slug>

## Mapping
- date → <csvHeader>
- amount → <csvHeader>            (or credit/debit pair)
- currency → <csvHeader | default=EUR>
- description → <csvHeader>
- account → <csvHeader | default=Main>
- category → <csvHeader | default=Uncategorized>

## Date format
<date-fns format>

## Amount sign
as-is | invert | split-credit-debit

## Counts
- rowCount: <N>
- classifyBatchSize: 50
```

### `result.md` — written by you after a successful commit

```
# Import result — <slug>

- inserted: <N>
- skippedDuplicates: <N>
- failed: <N>
- durationMs: <N>
- fxBackfillStatus: ok | partial | failed
- finishedAt: <ISO>
```

### Other artifacts (machine-written, you mostly read)

- `source.csv` — byte-copy of the user-supplied CSV. Written by `import_create_workdir`; mutated only by the `csv_*` heal tools (see `import_healing`). Reads with host file tools are allowed (and needed for classify-row iteration); never **write** it with host tools.
- `profile.json` — CSV inspection output, produced by `csv_inspect`.
- `mapping.json` — written by `import_write_mapping`.
- `classifications.jsonl` — append-only, written by `import_write_classifications`; one JSON object per line.
- `dryrun-report.json` — produced by `import_dry_run`.
- `result.json` — produced by `import_commit` on success.

## Phase flow

Most state-mutating MCP tools advance `state.md` as a side-effect and append a matching line to `decisions.md`:

| Slice                   | Entry phase                     | Exit phase                                                    | Advancing tool                 |
| ----------------------- | ------------------------------- | ------------------------------------------------------------- | ------------------------------ |
| `import_phase_init`     | — (pre-workdir)                 | `init`                                                        | `import_create_workdir`        |
| `import_phase_inspect`  | `init`                          | `init`¹                                                       | `csv_inspect` (read-only)      |
| `import_phase_map`      | `init`                          | `map`                                                         | `import_write_mapping`         |
| `import_phase_classify` | `map` (or `classify` on resume) | `classify`                                                    | `import_write_classifications` |
| `import_phase_verify`   | `classify`                      | `dryrun` after `import_dry_run`; `review`² after user verdict | `import_dry_run`               |
| `import_phase_finish`   | `review`²                       | `done`                                                        | `import_commit`                |

¹ `csv_inspect` does not change `state.md phase`, but it does append an `inspect — done: ...` line to `decisions.md`. ² `review` is skill-tracked only: no MCP tool sets it. Treat the user's verdict as the implicit boundary.

On any tool failure, `state.md`'s `lastError` is set by the failing tool and `decisions.md` receives a `failed:` line. Read both via `import_get_state` to recover.

## Resume

1. Scan `<vault>/jim/imports/` for the most recent slug, or accept a slug from the user.
2. Call `import_get_state({ slug })`. It returns `{ phase, recommendedSlice, ... }`.
3. Fetch `get_instructions({ name: recommendedSlice })` and continue. Use `classifyCursor` to resume the classification loop.

## Style

- Be terse with the user. Surface summaries (counts, samples). No row-by-row narration.
- `state.md` and `decisions.md` are server-maintained — never hand-edit either.
- Don't ask the user to confirm reads or dry-runs. The commit is the only gated step; the host handles its prompt.
- If `result.md` and `state.md phase: done` exist, the import is finished. Don't re-run without an explicit user request.
- Never **write** `source.csv` with host file tools — use the `csv_*` heal tools to mutate.
