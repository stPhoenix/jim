# Phase: map

Plan, then write the `ImportMapping`. Plan and map fuse into one author-then-write step.

## Work

### 1. Write `plan.md`

Use your host Write tool. Cover:

- column-to-Jim-field mapping
- chosen `dateFormat`
- chosen `amountSign` rule
- row count
- batch size for classification (default 50)

Keep it short. Layout shown in `import_overview`.

### 2. Author the `ImportMapping`

**Start from the server's draft.** `csv_inspect` writes `suggestedMapping`, `suggestedDrops`, `mappingConfidence`, and `mappingReadiness` into `profile.json`:

- `mappingReadiness === 'ready'` → accept `suggestedMapping` verbatim and skip ahead to step 3.
- `mappingReadiness === 'needs-review'` → start from `suggestedMapping` and revise only fields where `mappingConfidence[field]` is `low` or `none`.
- `mappingReadiness === 'incomplete'` → author from scratch, but treat any present `suggestedMapping.*` as a strong hint.

If `suggestedDrops` is non-empty, drop those columns via `csv_drop_columns` first — they are ≥95% empty.

- `csvFields`:
  - `date`, `amount` (or `credit` + `debit` via `splitCredit`), `description` — required headers.
  - `currency` — omit + use `defaultCurrency` if the CSV lacks the column.
  - `account`, `category`, `transaction_id`, `transfer_id` — optional.
- `dateFormat`: date-fns format string, typically `dateFormatCandidates[0]` from `profile.json`.
- `amountSign`:
  - `as-is` when sign already reflects credit/debit;
  - `invert` when expenses are stored positive;
  - `split-credit-debit` when two columns hold the halves (then set `splitCredit: { credit, debit }`).
- `defaultAccount` / `defaultCurrency` only when the CSV lacks the column.
- `skipRows` only when a banner row follows the header.

### 3. Call `import_write_mapping({ slug, mapping })`

On success the tool advances `state.md phase` to `map` and appends a `map — done: amountSign=<sign>, dateFormat=<fmt>` line to `decisions.md`.

On `-32011 mapping-invalid`:

- read `data.details` — server tells you which fields are wrong and lists the available headers
- fix the mapping, retry (the tool will append a `failed:` line on the bad attempt and a fresh `done:` line on the successful retry)

Common cause: `csvFields.<x>` references a header that doesn't exist in `source.csv` (typo, wrong case, dropped column). Server validates against `profile.json` if present, falls back to `source.csv` headers.

### 4. Verify the mapping before classifying

Call `import_preview_mapping({ slug })` — applies the mapping to the first 5 source rows and returns each row's mapped output plus `fieldErrors`. Cheap sanity check; no DB writes.

- Empty `summary.invalid` and the mapped `date`/`amount`/`currency`/`description` look right → proceed.
- Any `fieldErrors` → revise the mapping (e.g. wrong `dateFormat`, wrong `amount` header, missed `amountSign: 'invert'`) and call `import_write_mapping` again, then re-preview.

Skipping this step risks classifying 50+ rows against a broken mapping; `import_dry_run` only catches it later.

## After

Fetch `get_instructions({ name: 'import_phase_classify' })`.

## On tool error

For `-32011 mapping-invalid` → fix mapping, retry `import_write_mapping`. For other codes → follow `recommendedSlice` from `import_get_state` (`import_healing` or `import_errors`).
