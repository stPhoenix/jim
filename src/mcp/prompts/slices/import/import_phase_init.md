# Phase: init

Setup work before any CSV inspection.

## Work

1. Call `vault_info`. Confirm `apiVersion` matches what your host expects. On mismatch, stop and report.
2. Call `import_create_workdir({ csvPath })`. The tool creates the workdir, byte-copies the source CSV to `<workdir>/source.csv`, and seeds both `state.md` (phase=`init`) and `decisions.md` (with the `created workdir` line). Record `slug` and `absWorkdir` from the result.

Heal tools (`csv_drop_columns`, `csv_normalize_encoding`, `csv_change_delimiter`, etc.) are available in `init` — useful when `csv_inspect` will fail immediately on a malformed CSV. See `import_healing` for the symptom → tool table.

## After

Fetch `get_instructions({ name: 'import_phase_inspect' })` and run `csv_inspect`.

## On tool error

`import_create_workdir` failure: the partial workdir is removed before the error throws. Stop and surface to the user — there is nothing to resume from. Other tools: call `import_get_state({ slug })` and follow `recommendedSlice`.
