# F09 — Tool `import_create_workdir`

## Purpose

Thin tool registration over F05's `createWorkdir`. Given a vault-relative CSV path, generates a slug, creates `<vault>/.jim/imports/<slug>/`, seeds `state.md` with `phase: init`, returns `{ slug, absWorkdir, vaultRelWorkdir }`. Covers [`context.md#fr-09`](../../context.md), [`context.md#nfr-07`](../../context.md).

## Scope

In scope

- Register tool `import_create_workdir`, input `{ vaultRelCsvPath: string }`, output `{ slug, absWorkdir, vaultRelWorkdir }`.
- Call F05's `resolveVaultPath` → `slugFor` → `createWorkdir`.
- Initial `state.md` machine block has `phase: init`, `jimApiVersion: 1.0`, `slug`, `csvPath`, `workdir`, `startedAt`, `updatedAt`.
- Wrap in `withMcpLog`.

Out of scope

- All filesystem mechanics (owned by F05).

## Acceptance criteria

1. Out-of-vault `vaultRelCsvPath` → `-32016 path-out-of-vault` (FR-09).
2. Slug is unique per call (timestamp-derived); same-second collision retries with `-2`, `-3`, … suffix (FR-09).
3. `state.md` seed contains the fenced `jim-state` block parseable by F14's `import_get_state`; round-trip equivalence verified (FR-09).
4. Required state fields populated: `phase: init`, `jimApiVersion`, `slug`, `csvPath`, `workdir`, `startedAt`, `updatedAt` (FR-09).
5. Calling twice with the same CSV path returns two distinct slugs and two distinct workdirs (no shared state).

## Dependencies

- F05 — all workdir mechanics.
- F03, F04 — auth + logging.

## Implementation notes

- Tool at `src/mcp/tools/importWorkdir.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- Pure delegation; no business logic beyond Zod validation and a single F05 call chain. See [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md) KISS + Single-Responsibility.

## Open questions

- None.
