# Compliance iteration 1 — F10

- AC1 valid mapping → write + bump + ok: PASS (test `tools.importMapping.test.ts:73`).
- AC2 invalid Zod → -32011 with details: PASS (test `:88`).
- AC3 split-credit-debit w/o splitCredit → -32011: PASS (test `:97`).
- AC4 unknown CSV header when profile.json exists → -32011 `data.details.unknownHeader`: PASS (test `:114`); header check skipped when profile absent (test `:139`).
- AC5 workdir missing → -32012: PASS (test `:150`).
- AC6 last-write-wins + updatedAt bump: PASS (test `:160`).
- AC7 atomic write: PASS — inherits `writeStructured` from F05 (temp + rename).

Scope coverage: all bullets satisfied.
Out-of-scope audit: clean.
Integration gate (§5.3.1): PASS — `registerImportWriteMappingTool` imported by `src/main.ts`.
Stub-body gate: PASS.
Storybook coverage: skipped.
QA aggregate: PASS.

## Verdict: PASS
