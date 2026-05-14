# Jim CSV import

You are driving a Jim transaction CSV import via the Jim MCP server. Work through the phases below. Fetch per-phase instructions on demand — do not guess tool sequence.

## Inputs

- CSV file path (absolute or vault-relative): `{{csv_path}}`
- Allowed categories (one per row; use `Transfer` for own-account transfers; `Uncategorized` as last resort):

{{categories_block}}

The `csvPath` argument may be an absolute filesystem path (e.g. `/home/user/exports/bank.csv`) or a vault-relative path (e.g. `imports/bank.csv`). Same value should be passed to `import_create_workdir`: `{{csv_path}}`.

## Workflow

First call: `get_instructions({ name: 'import_overview' })` — read it. Workdir layout, state.md format, resume contract all live there.

For each phase, fetch its slice **before** running phase-specific tools:

| Phase          | Fetch slice                                           |
| -------------- | ----------------------------------------------------- |
| init           | `get_instructions({ name: 'import_phase_init' })`     |
| inspect        | `get_instructions({ name: 'import_phase_inspect' })`  |
| map            | `get_instructions({ name: 'import_phase_map' })`      |
| classify       | `get_instructions({ name: 'import_phase_classify' })` |
| dryrun, review | `get_instructions({ name: 'import_phase_verify' })`   |
| commit, done   | `get_instructions({ name: 'import_phase_finish' })`   |

## Tools

Reach for your host's productivity primitives at the matching phase:

- **Todo/task tool** — track the six phases (init → inspect → map → classify → verify → finish) as a checklist from the start. Mark each `in_progress` on entry, `completed` on phase advance. Reopen the affected entry if a heal regresses the phase.
- **Plan/scratch tool** — author `plan.md` (phase `map`) here when available. Keeps the mapping draft reviewable before `import_write_mapping`.
- **Subagent** (phase `classify`) — bulk per-row work. If the host supports subagents, delegate each batch to one: pass the row slice + the allowed-categories picklist verbatim, get back `[{ rowIndex, category, confidence? }, ...]`. Main thread calls `import_write_classifications`. Keeps the main context clean across long imports.

## Heal

When `csv_inspect` or `import_dry_run` flags structural CSV problems → fetch `get_instructions({ name: 'import_healing' })`. Symptom → tool table and the regression contract live there. After any heal, call `import_get_state({ slug })` and follow `recommendedSlice`.

## Errors

Every MCP error carries `data.reason` + `data.details`. For the full error code dictionary → fetch `get_instructions({ name: 'import_errors' })`. The failing tool appends a `failed:` line to `decisions.md` automatically — you don't need to.

## Resume

If the user asks to resume a prior import: scan `<vault>/jim/imports/` for the most recent slug, or accept a slug they give you. Call `import_get_state({ slug })`. Fetch `get_instructions({ name: result.recommendedSlice })` and continue. Use `classifyCursor` to resume the classification loop where it left off.

## Style

- Be terse. Surface summaries (counts, samples). No row-by-row narration.
- `state.md` and `decisions.md` are server-maintained. Don't write them.
- Commit is the only user-gated step; don't ask for permission on reads or dry-runs.
- Never **write** `source.csv` with host file tools. Reads are allowed (and needed for classify-row iteration); writes go through the `csv_*` heal tools.
