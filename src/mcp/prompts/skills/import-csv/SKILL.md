---
name: jim-import-csv
description: 'Use when the user asks to import a CSV bank statement into Jim, or attaches a `.csv` and says import/load/parse/add. Drives the multi-phase MCP workflow via the Jim MCP server.'
---

# Jim — CSV import quickstart

Compact entry point for the Jim MCP CSV-import workflow. Do not guess tool sequence — fetch per-phase instructions on demand.

## First call

```
get_instructions({ name: 'import_overview' })
```

Read it. It lists phases, workdir layout, and the resume contract.

## Per-phase loop

For each phase, fetch its slice **before** running phase-specific tools:

```
get_instructions({ name: 'import_phase_<phase>' })
```

Phases in order:

1. `import_phase_init` — `vault_info`, `import_create_workdir`.
2. `import_phase_inspect` — `csv_inspect`. Gap checks.
3. `import_phase_map` — write `plan.md`, then `import_write_mapping`.
4. `import_phase_classify` — iterate rows, `import_write_classifications`.
5. `import_phase_verify` — `import_dry_run`, fix, repeat until clean. User confirms.
6. `import_phase_finish` — `import_commit`, `result.md`, optional `import_cleanup_workdir`.

## Host primitives

Use Claude Code's own tools alongside the MCP workflow:

- **TaskCreate** the six phases as a todo list at start: `init`, `inspect`, `map`, `classify`, `verify`, `finish`. **TaskUpdate** to `in_progress` on entry, `completed` on phase advance. If a heal regresses the phase, reopen the affected task.
- **Plan tool** (optional) — use it in phase `map` to draft `plan.md` for review before `import_write_mapping`. Skip if the mapping is trivial.
- **Agent** subagent for `classify` — for every batch (default 50 rows), spawn a `general-purpose` Agent. Pass:
  - the row slice (rowIndex + raw fields)
  - the allowed-categories picklist verbatim (incl. `Transfer`, `Uncategorized`)
  - instruction: return `[{ rowIndex, category, confidence? }, ...]` only — no narration.
    Main thread collects results and calls `import_write_classifications`. Keeps row-by-row reasoning out of the main context window across long imports.

## State is server-maintained

Two files in the workdir track progress; **both are written by MCP tools, not by you**:

- `state.md` — current phase, cursor, last error. Read it with `import_get_state({ slug })`. Never hand-edit.
- `decisions.md` — append-only audit log. Every state-mutating tool appends one line: `enter:`, `done:`, `failed:`, `heal-done:`, `heal-regressed:`. You may read it for context; do not write to it.

Your only durable artefact is `plan.md` (phase `map`) and `result.md` (after commit).

## Resume / regression

When uncertain about phase (resume, after a heal, after an error), call:

```
import_get_state({ slug })
```

It returns `{ phase, recommendedSlice, ... }`. Fetch `get_instructions({ name: recommendedSlice })` and continue. **Trust state, not memory** — heal tools can regress the phase.

## Errors

- `-32010 csv-parse-failed` → `get_instructions({ name: 'import_healing' })`. Heal, then re-run.
- Any other error code → `get_instructions({ name: 'import_errors' })`.

The failing tool sets `lastError` and appends a `failed:` line to `decisions.md` for you. Read `recommendedSlice` from `import_get_state` to know where to go next.

## Rules

- Don't write `state.md` or `decisions.md` — the server owns them.
- Don't write `source.csv` with host file tools. Reads are allowed (needed for classify-row iteration); writes go through `csv_*` heal tools.
- The commit is the only user-gated step. Don't ask for permission on reads or dry-runs.
