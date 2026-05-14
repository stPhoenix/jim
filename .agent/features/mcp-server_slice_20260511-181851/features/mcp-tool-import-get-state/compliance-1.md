# Compliance iteration 1 — F14

- AC1 returns full ImportState shape: PASS — `readState` returns Zod-validated `ImportState` (test `:62`).
- AC2 missing workdir → -32012: PASS (test `:71`).
- AC3 malformed state.md → -32602 with parseError details: PASS (test `:80`).
- AC4 idempotent (no writes): PASS (test `:97`).

Scope: pure delegation, single-responsibility OK. Out-of-scope: clean.

Integration gate: PASS (`registerImportGetStateTool` imported by `src/main.ts`).
Stub-body gate: PASS.
Storybook coverage gate: skipped.
QA aggregate: PASS.

## Verdict: PASS
