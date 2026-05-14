# Healing a broken CSV

Bank CSVs are messy. When `csv_inspect` or `import_dry_run` flags structural problems, use a heal tool to rewrite `source.csv` in place rather than asking the user to edit it.

Every heal tool re-parses the result; if the rewrite would produce an unparseable CSV, the original file is left intact and the tool throws `-32010 csv-parse-failed`.

Heal tools clear `lastError`, append a `heal-done: <toolName>` line to `decisions.md`, and delete `dryrun-report.json` (its row indices would go stale). They reject when phase is `commit` or `done` (`-32013 phase-mismatch`). Heals are available in `init` — when `csv_inspect` returns `csv-parse-failed`, use a heal first.

## Regression contract — important

Some heals can regress `state.md` to an earlier phase:

- `csv_drop_columns` deletes `mapping.json` and regresses to `inspect` if any dropped header is referenced by the current mapping. Response signals `changes.mappingInvalidated: true` and `changes.mappingHeadersAffected: [...]`. The server also appends a `heal-regressed: mapping invalidated, headers=<list>` line to `decisions.md`.

After any heal, **call `import_get_state({ slug })`**. The returned `recommendedSlice` tells you which slice to fetch next — trust state, not memory.

## Symptom → tool

| Symptom                                                                                        | Tool                                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UTF-8 BOM (visible as a `﻿` artefact in the first header)                                      | `csv_normalize_encoding({ slug })`. UTF-16 must be re-saved as UTF-8 outside Jim.                                                                                                                          |
| Wrong delimiter, or you want canonical commas                                                  | `csv_change_delimiter({ slug, to: ',' })`. Round-trips quoting; accepts `,` `;` `\t` `\|`.                                                                                                                 |
| Header misspelled, has whitespace, or shadows a Jim field                                      | `csv_rename_headers({ slug, renames: [{ from, to }, ...] })`. Rejects when a target collides with another column.                                                                                          |
| A banner row, sub-total, or known-corrupt row sits in the data                                 | `csv_drop_rows({ slug, rowIndices: [...] })`. Classifications for those rows are removed; higher indices shift down automatically.                                                                         |
| A single cell is wrong (truncated description, bad number, stray space)                        | `csv_set_cells({ slug, edits: [{ rowIndex, column, value }, ...] })`. Whatever you write must survive CSV re-parse; otherwise the call is rejected with no change.                                         |
| Header column count drifts from data rows (e.g. 8 headers, 9 fields/row from a trailing comma) | `csv_drop_columns({ slug, columnIndices: [...] })`. Operates on raw text (header-less parse) — safe to call when `csv_inspect` still throws `csv-parse-failed`. Regresses mapping if affected (see above). |

## Recovery loop

1. Identify the symptom; pick the matching heal tool.
2. Call it. The tool clears `lastError`, appends `heal-done:` (and possibly `heal-regressed:`) lines to `decisions.md`, and may regress phase (see "Regression contract" above).
3. Call `import_get_state({ slug })`. Read `recommendedSlice` — heal-induced phase regression routes here.
4. Fetch `get_instructions({ name: recommendedSlice })` and continue. Do not jump back to the failing tool blindly.
5. If `changes.mappingInvalidated: true`, the recommended slice will route through `inspect` → `map` before the original failing tool can be retried.
