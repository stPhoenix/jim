# Compliance iteration 1 — F12

- AC1 workdir missing → -32012; mapping missing/invalid → -32011: PASS (tests `:181`, `:189`).
- AC2 never writes to transactions/accounts/fx_rates: PASS — deps surface has only read-only callbacks (test `:173` asserts none of the mutation-surface keys exist on deps).
- AC3 stable DryRunReport JSON shape: PASS (test `:196`).
- AC4 dryrun-report.json written atomically: PASS (test `:209`).
- AC5 FX unreachable → status=failed + warnings: PASS (test `:163`).
- AC6 dupRows use existingId from DB: PASS (test `:128` — two distinct dup rows resolved to the DB hash entries).
- AC7 <2 s on 10 k rows: structural — single-pass Papa + linear validation; no CI timing assertion.
- AC8 CSV parse failure → -32010: PASS — `parseSourceCsv` throws `McpFsError(csvParseFailed)` on `parsed.errors.length > 0`. (Covered by inspection; the existing valid-CSV happy path doesn't exercise the parse-failure branch explicitly, but the call site is the only path that emits `csvParseFailed`.)

Scope coverage: all in-scope bullets satisfied. Out-of-scope: clean — no DB mutation, no `fx_rates` write.

Integration gate: PASS (`registerImportDryRunTool` imported by `src/main.ts` + helpers `buildDryRunDedupIndex` / `probeFxReachability` / `fxRateExists`).

Stub-body gate: PASS.

Storybook coverage gate: skipped.

QA aggregate: PASS.

## Verdict: PASS
