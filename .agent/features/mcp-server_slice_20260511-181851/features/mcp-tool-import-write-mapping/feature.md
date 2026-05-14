# F10 — Tool `import_write_mapping` + `ImportMapping` Zod schema

## Purpose

Persist the agent-authored `ImportMapping` for a workdir, after Zod-validating its shape and cross-checking referenced CSV headers against the previously written `profile.json` where possible. Covers [`context.md#fr-10`](../../context.md), [`context.md#fr-19`](../../context.md), [`context.md#nfr-09`](../../context.md).

## Scope

In scope

- Register tool `import_write_mapping`, input `{ slug: string, mapping: ImportMapping }`, output `{ ok: true }` or structured error.
- `ImportMapping` Zod schema covering `csvFields`, `dateFormat`, `amountSign` (`'as-is' | 'invert' | 'split-credit-debit'`), `splitCredit` (required when `amountSign === 'split-credit-debit'`), `defaultAccount?`, `defaultCurrency?`, `skipRows?`.
- Reject with `-32011 mapping-invalid` listing the offending field path (Zod error) in `data.details`.
- Cross-validation: every CSV header referenced in `csvFields` must exist in the previously written `profile.json` (if present in the workdir); unknown header → `-32011` with `data.details.unknownHeader`.
- Overwrite prior `mapping.json` atomically (last-write-wins) via F05's `writeStructured`.
- Bump `state.md updatedAt` via F05's `writeState`.
- Wrap in `withMcpLog`.

Out of scope

- Mapping semantics (`amountSign` interpretation lives in F12's dry-run + F13's commit, both delegated to existing `src/import/`).

## Acceptance criteria

1. Valid `ImportMapping` → writes `mapping.json` atomically, bumps `updatedAt`, returns `{ ok: true }` (FR-10).
2. Invalid Zod shape → `-32011 mapping-invalid` with `data.details` listing every Zod issue (`path`, `message`) (FR-10, FR-19).
3. `amountSign === 'split-credit-debit'` without `splitCredit` → `-32011` (Zod refinement).
4. Header referenced in `csvFields` but missing from existing `profile.json` → `-32011 mapping-invalid` with `data.details.unknownHeader` (FR-10). When no `profile.json` exists yet, header existence is not checked.
5. Workdir missing → `-32012 workdir-missing`.
6. Last-write-wins: a second call with a different mapping overwrites the first; round-tripping via F05's `readState` shows updated `updatedAt`.
7. Write is atomic (temp + rename + fsync) — concurrent crash leaves either the old or the new file, never a partial write (NFR-09).

## Dependencies

- F09 — workdir must exist.
- F05 — `writeStructured`, `writeState`.
- F03, F04 — auth + logging.

## Implementation notes

- Tool at `src/mcp/tools/importMapping.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- Zod usage and refinements per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Zod section (`.describe`, `.refine` for `splitCredit` constraint).
- Schema location `src/mcp/schemas.ts` per project structure; reuse it across `import_dry_run` + `import_commit` validation.

## Open questions

- Whether header-existence check should also flag `defaultAccount` / `defaultCurrency` against existing `accounts` / `transactions` data. Default v0: no — those are free-form strings; the dry-run will report `newAccounts`.
