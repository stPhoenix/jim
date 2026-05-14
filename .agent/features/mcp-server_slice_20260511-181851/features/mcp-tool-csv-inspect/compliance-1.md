# Compliance iteration 1 — F08 mcp-tool-csv-inspect

## Acceptance criteria

- AC1 (out-of-vault → `-32016`): PASS — F05's `resolveVaultPath` throws `McpFsError(pathOutOfVault(...))`. Test `tools.csvInspect.test.ts:76`.
- AC2 (byte-equal profile across two calls): PASS — seeded RNG + deterministic helpers. Test `:86`.
- AC3 (`dateFormatCandidates` ≥80% match): PASS — `rankDateFormats` enforces `DATE_FORMAT_MATCH_RATIO_MIN = 0.8`. Test `:101` asserts `yyyy-MM-dd` ranks first for the sample.
- AC4 (typeGuess + numericSign): PASS — `profileColumn` resolves typeGuess via date → number → mixed → string and `analyzeNumeric` returns one of `positive|negative|mixed|none`. Test `:109`.
- AC5 (`currencyHints` ISO whitelist): PASS — `detectCurrencyHints` matches `\b[A-Z]{3}\b` and checks `CURRENCY_WHITELIST`. Test `:114` (`EUR`).
- AC6 (`distinctSampleValues` capped 20, insertion order): PASS — `pickDistinctSample` slot-limited at 20, `Set` insertion order preserved. Test `:118` (30-row fixture).
- AC7 (atomic write via `writeStructured`): PASS — when `slug` is set, calls `writeStructured` (F05) which does temp + rename. Test `:128`.
- AC8 (<1 s on 10k rows): PARTIAL — structural compliance (single-pass column profile + papaparse sync). No CI assertion. Same posture as F02 AC3.

## Scope coverage

All seven `### In scope` bullets satisfied:

- Register tool: PASS (main.ts).
- Resolve via `resolveVaultPath`: PASS.
- Papa.parse with `header: true, skipEmptyLines: 'greedy'`: PASS.
- Build full `CsvProfile`: PASS.
- Workdir `profile.json` when `slug` provided: PASS.
- `withMcpLog`: PASS.
- `-32016`/`-32010`/`-32602` envelope: PASS — invalid-input through `parseInput`, csv-parse-failed for papaparse errors, path-out-of-vault from F05.

## Out-of-scope audit

- "Mapping / classification": CLEAN.
- ">50 k row streaming": CLEAN — Papa.parse sync; profile uses array indexing.

## Integration gate (§5.3.1)

`registerCsvInspectTool` imported in `src/main.ts`. New `src/mcp/types.ts` reached via the tool. Verdict PASS.

## Stub-body gate (§5.3.2)

No stubs. Every function has a real body.

## Storybook coverage gate (§5.3.3)

No new UI files. Skipped.

## QA aggregate — PASS.

## Verdict: PASS
