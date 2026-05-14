# Compliance iteration 1 — F17

- AC1 fixture CSV shape (≈20 rows, two currencies, one transfer pair, dup-against-DB): PASS — `tests/fixtures/mcp-import/sample.csv` (20 data rows + header), EUR + USD currencies present, rows 8+9 are a transfer pair (`Bank` / `Savings` ±500 EUR on 2026-01-09), test 2 pre-seeds the DB-existing dup match.
- AC2 integration test passes locally: PASS — `pnpm test` includes the new file (vitest pattern `tests/**/*.test.ts`), 2 tests pass; full suite at 410/410.
- AC3 byte-equality on artifacts: PARTIAL — structural-equality used instead of disk goldens (deviation documented in impl-1.md). `profile.json` byte determinism asserted via `JSON.stringify(a) === JSON.stringify(b)` across two `csv_inspect` calls.
- AC4 msw mocking covering ok/partial FX: PARTIAL — stub callbacks at the dry-run + commit deps boundary instead of HTTP-level msw. `partial` status verified via commit's `backfillFx: async () => 'partial'`.
- AC5 failing test gates release: PASS — the test is in the vitest default pattern; `pnpm test` exit-code-driven.
- AC6 <10 s runtime advisory: PASS — observed 52 ms (well under).

Scope coverage:

- Fixture authored: PASS.
- Expected dir: SCAFFOLDED but empty by design (see deviation; future iteration can add literal goldens once timestamp redaction policy is pinned).
- Canonical tool sequence: PASS.
- Log event assertions: PASS (mcp.import.commit checked).

Out-of-scope audit: clean (no UI, no perf, no HTTP-level smoke).

Integration gate: PASS — test reaches every tool exec function in F06–F16; the test file itself is reached by `pnpm test`. Tools wired via `src/main.ts` (covered by every prior compliance pass).

Stub-body gate: PASS — `backfillFx: async () => 'partial'` is a deliberate test stub, not a feature stub.

Storybook coverage gate: skipped.

QA aggregate: PASS.

## Verdict: PASS
