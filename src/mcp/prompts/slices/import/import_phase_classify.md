# Phase: classify

Assign one allowed category per row.

## Work

1. Read `<absWorkdir>/source.csv` via your host's file tools. Iterate rows in batches of 50 (or the size you picked in `plan.md`).
2. For each batch, **delegate classification to a subagent** when your host supports one (Claude Code: `Agent` tool, `general-purpose` subagent type). Hand it:
   - the row slice (rowIndex + raw fields)
   - the allowed-categories picklist verbatim (incl. `Transfer`, `Uncategorized`)
   - instruction: return `[{ rowIndex, category, confidence? }, ...]` only — no narration.

   If no subagent is available, classify inline. Either way, each row gets one category from the picklist passed by the host (or `import_overview`'s default if your host doesn't override).

3. After every batch, call `import_write_classifications({ slug, items, allowedCategories })`.
   - `allowedCategories` is the picklist passed verbatim — server validates `items[].category` against it.
   - `items` shape: `[{ rowIndex, category, confidence? }, ...]`.

Each successful batch appends `classify — batch +<N>, totalRecorded=<M>` to `decisions.md` and advances `state.md phase` to `classify`.

### Resume

`classifications.jsonl` is the source of truth. `state.md` carries `classifyCursor: { row, total }`. On resume:

- Call `import_get_state({ slug })`. Read `classifyCursor.row`.
- Skip rows already in `classifications.jsonl`. Resume from row N.

## After

Confirm `classifyCursor.row === classifyCursor.total` (call `import_get_state`). If the cursor lags, another batch is still owed — stay in classify. Otherwise fetch `get_instructions({ name: 'import_phase_verify' })`.

## On tool error

For `-32017 unknown-category` → the server's `data.details` lists offending items. Fix only those and resend just those. Stay in classify. For other codes → follow `recommendedSlice` from `import_get_state`.
