# Error code dictionary

Every MCP error carries `data.reason` + `data.details`. Read both before reacting.

| Code     | Reason              | Recovery                                                                                                                                                                                                                                           |
| -------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-32001` | `auth-required`     | Token rotated. Tell the user to update host config.                                                                                                                                                                                                |
| `-32010` | `csv-parse-failed`  | Source CSV is unparseable. Fetch `get_instructions({ name: 'import_healing' })`, apply matching heal, re-run.                                                                                                                                      |
| `-32011` | `mapping-invalid`   | Read `details`. Common causes: `csvFields.<x>` references unknown header; missing `splitCredit` when `amountSign='split-credit-debit'`; missing `csvFields.amount` when `amountSign='as-is'\|'invert'`. Fix mapping, retry `import_write_mapping`. |
| `-32012` | `workdir-missing`   | The slug is wrong or the workdir was deleted. Confirm with the user; create a new workdir if needed.                                                                                                                                               |
| `-32013` | `phase-mismatch`    | Another commit is in flight, or you skipped a phase. Call `import_get_state({ slug })`, follow `recommendedSlice`.                                                                                                                                 |
| `-32016` | `path-out-of-vault` | Path is empty or contains a `..` traversal segment. Ask the user for a valid path (absolute or vault-relative without `..`).                                                                                                                       |
| `-32017` | `unknown-category`  | Category not in `allowedCategories ∪ categories_existing`. `details` lists offending items. Fix only those items and resend.                                                                                                                       |
| `-32020` | `fx-unavailable`    | Frankfurter unreachable during dry-run. Proceed; commit will retry. If still failing at commit, `result.fxBackfillStatus` flags it.                                                                                                                |
| `-32602` | `invalid-input`     | Zod rejected your input. `details` carries the issue list.                                                                                                                                                                                         |

## After any error

The failing tool already appended a `<phase> — failed: <code> <reason>` line to `decisions.md` and set `lastError` in `state.md`. To recover:

1. Call `import_get_state({ slug })`. Read `phase`, `lastError`, and `recommendedSlice`.
2. Fetch `get_instructions({ name: recommendedSlice })` and follow it. Common routes:
   - `-32010 csv-parse-failed` / `-32017 unknown-category` → `import_healing` (heal then re-enter).
   - `-32011 mapping-invalid` → stay on `import_phase_map`, fix mapping, retry `import_write_mapping`.
   - `-32013 phase-mismatch` → trust `recommendedSlice`; the agent had stale memory of the phase.
   - Anything else → re-fetch the failing phase's slice.

Re-enter the phase only after `lastError` clears — successful re-attempts of the failing tool clear `lastError` and append a fresh `done:` line.
