# F17 — Smoke fixture + end-to-end integration test

## Purpose

Author a self-contained fixture (`tests/fixtures/mcp-import/`) and a Vitest integration test that boots the MCP server on an ephemeral port against an in-memory `FinanceDb`, drives the tools in the canonical sequence, and asserts byte-equality (modulo timestamps) against `expected/*`. Gates release. Covers [`context.md#fr-22`](../../context.md).

## Scope

In scope

- Author `tests/fixtures/mcp-import/sample.csv` — ~20 rows, two currencies (e.g. EUR + USD), one duplicate row, one transfer pair (two opposite-sign rows between two of-the-user's accounts).
- Author `tests/fixtures/mcp-import/expected/`:
  - `profile.json` — deterministic shape produced by F08.
  - `mapping.json` — the mapping the test posts (canonical).
  - `classifications.jsonl` — canonical assignments.
  - `dryrun-report.json` — redacted timestamps.
  - `result.json` — redacted `durationMs`.
- Author `tests/fixtures/mcp-import/README.md` (one paragraph describing the scenario).
- Author `tests/integration/mcp-import.test.ts` (path may shift per project layout) that:
  - Spins up an in-memory `FinanceDb`.
  - Boots the MCP server on an ephemeral port via F02 (`mcp.enabled = true`, random port).
  - Authenticates with a known token.
  - Drives `vault_info`, `csv_inspect`, `import_create_workdir`, `import_write_mapping`, `import_write_classifications`, `import_dry_run`, `import_commit`, in the canonical sequence.
  - Asserts byte-equality of every artifact in `expected/` (after timestamp redaction).
  - Asserts emitted log events match the FR-20 list with expected counts.
  - Asserts the commit's `ImportResult` matches `expected/result.json` (less `durationMs`).
- Mock FX via `msw` per [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) (mock-HTTP row).

Out of scope

- UI tests (handled by Storybook variants in F01).
- Performance assertions (NFR-03..NFR-05 are validated separately; this test focuses on correctness).

## Acceptance criteria

1. Fixture CSV contains: ~20 rows; two currencies; one row whose `(date, account, amount, currency, description)` hash matches another row exactly (duplicate); one transfer pair (positive amount on account A and equal-magnitude negative on account B, same date, "transfer" hint) (FR-22).
2. Integration test passes locally (`pnpm test` — Vitest) (FR-22).
3. Asserted byte-equality (after timestamp redaction): `profile.json`, `mapping.json`, `classifications.jsonl`, `dryrun-report.json`, `result.json` (FR-22).
4. FX is served by an `msw` server fixture configured to return one currency hard, one currency soft-failed (404) — covers `'ok' | 'partial'` paths in `fxBackfillStatus`.
5. Failing the test gates release in CI — listed in `pnpm test` and `pnpm precommit` checklist.
6. Test runs in < 10 s on dev hardware (advisory; not a hard NFR).

## Dependencies

- F06..F16 — all the tools the test drives.
- Existing test stack: Vitest, msw, sql.js per [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) Testing section.
- Existing mocks under [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) `tests/mocks/`.

## Implementation notes

- Tests + fixtures path layout per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) (`tests/` section).
- Timestamp redaction: normalize every `*At` field + `durationMs` to a frozen string before diffing — see [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Testing section (no real clock; `vi.useFakeTimers`).
- Use `msw` for the Frankfurter mock, fixture-bound (NFR-04 dry-run reachability + commit partial backfill).
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): no custom HTTP harness, no real network.

## Open questions

- Where to keep the integration test file (`tests/integration/` is project-conventional; check existing `tests/unit/` parent for siblings before placing). Default v0: new `tests/integration/` subtree.
- Whether the test should also assert the SSE auth gate (401 for missing token). Default: include it as a separate adjacent unit test rather than bundling into the import-flow test.
