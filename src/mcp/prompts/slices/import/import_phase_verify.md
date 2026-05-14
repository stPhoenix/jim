# Phase: verify (dryrun + review)

Iterate: dry-run → fix → re-run → user-confirm → commit.

## Work

### 1. Run dry-run

Call `import_dry_run({ slug })`. Read `dryrun-report.json` if the response is summary-only. On success the tool advances `state.md phase` to `dryrun` and appends a `dryrun — done: total=N, valid=N, invalid=N, dup=N, newAccounts=N, fx=<status>` line to `decisions.md`.

### 2. Branch on findings

| Finding                            | Action                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `invalidRows.length > 0`           | Report row + field + reason to the user. See branches below.                               |
| `dupRows.length > 0`               | State they'll be auto-skipped on commit. Proceed unless the user objects.                  |
| `newCategories.length > 0`         | List to the user; confirm acceptable. (All are from the allowed list; just not in DB yet.) |
| `newAccounts.length > 0`           | List to the user; confirm they should be created.                                          |
| `fxBackfill[].status === 'failed'` | Warn: commit will proceed; main-currency display needs manual FX retry later.              |

### Invalid-row branches

- **Cell-level data error** (truncated description, bad number, stray space) → `csv_set_cells({ slug, edits: [{ rowIndex, column, value }, ...] })`. Re-run dry-run.
- **Mapping is wrong** (wrong header, wrong date format, wrong amount sign) → revise the mapping, call `import_write_mapping` again. Re-run dry-run.
- **Rows are unrecoverable / non-data** (banners, sub-totals) → `csv_drop_rows({ slug, rowIndices: [...] })`. The tool shifts classifications. Re-run dry-run.

After every heal, re-call dry-run. Repeat until `invalidRows` is empty.

### 3. Surface verdict to user

Brief summary: counts in / out, new accounts, FX status. Wait for user confirmation before commit.

## After

Once the user confirms, fetch `get_instructions({ name: 'import_phase_finish' })` and call `import_commit`. (No MCP tool sets `phase=review`; treat the user's verdict as the implicit boundary.) On deny, stop. State stays at `dryrun`.

## On tool error

For `-32010 csv-parse-failed` on `import_dry_run` → follow `import_healing`. For `-32011 mapping-invalid` → revise mapping, call `import_write_mapping`, re-run dry-run. Otherwise → follow `import_errors`.
