# Phase: inspect

Analyze CSV structure. Produces `profile.json`.

## Work

1. Call `csv_inspect({ csvPath: '<absWorkdir>/source.csv', slug })`. `profile.json` lands in the workdir; the tool also appends an `inspect — done: ...` line to `decisions.md`.
2. If the response is bulky, read `profile.json` from disk via your host's file tools rather than re-requesting.
3. `dateFormatCandidates` is ranked by match ratio — pick the top one unless evidence says otherwise.
4. The profile also carries `suggestedMapping`, `suggestedDrops`, `mappingConfidence`, and `mappingReadiness` — server-computed draft mapping derived from headers + per-column profiles. Use it as the starting point in phase `map` instead of authoring from scratch. Override only fields where confidence is `low` or `none`.

> **No phase advance.** `csv_inspect` is read-only — `state.md phase` stays at `init`. The new line in `decisions.md` is the durable record that inspect ran.

## Gap checks

### Required Jim transaction fields

Jim's transactions table requires `date`, `amount` (or `credit` + `debit`), `currency`, `description`, `account`, `category`. For each, locate a matching CSV header in `profile.headers`:

- exact name (case-insensitive) first,
- then by evidence (`typeGuess`, `currencyHints`, `numericSign`, `distinctSampleValues`).

If any required field has no matching header, stop and surface a single gap report. For each missing field list:

- the field name
- the 3 closest candidate headers from `profile.headers`
- the resolution options below

Wait for the user's answer before phase 3.

| Missing field                                           | Options                                                                                                           |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `currency`                                              | Default ISO 4217 code (used as `defaultCurrency` in the mapping); or pick a header with matching `currencyHints`. |
| `account`                                               | Default account name (used as `defaultAccount`); or pick a header.                                                |
| `category`                                              | Default from the allowed-categories list (applied in phase 5 to every row); or pick a header.                     |
| `date`, `amount` (or `credit` + `debit`), `description` | No default possible. Ask user to pick the correct header (renaming if needed) or abort.                           |

### Date format

For the chosen date column, if `dateFormatCandidates` is empty (no format reached the 0.8 match ratio), stop and ask the user. Show 3–5 raw samples from that column's `distinctSampleValues` and request either:

- a date-fns format string (e.g. `dd MMM yyyy`, `d/M/yy`)
- a different date column

Wait for the answer; the chosen format will land in `mapping.json` in phase 3.

## After

Fetch `get_instructions({ name: 'import_phase_map' })`.

## On tool error

For `-32010 csv-parse-failed` → follow `import_healing`. For other codes → follow `import_errors`. The failing tool writes the `failed:` line for you; just call `import_get_state` and follow `recommendedSlice`.
