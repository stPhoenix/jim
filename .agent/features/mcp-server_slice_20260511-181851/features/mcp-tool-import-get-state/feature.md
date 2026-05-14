# F14 — Tool `import_get_state`

## Purpose

Resume helper. Reads the fenced `jim-state` block in a workdir's `state.md`, returns the parsed `ImportState`. Lets an agent rejoin an in-progress import after a host restart. Covers [`context.md#fr-14`](../../context.md), [`context.md#fr-19`](../../context.md).

## Scope

In scope

- Register tool `import_get_state`, input `{ slug }`, output `ImportState`.
- Delegate to F05's `readState(slug)`.
- Wrap in `withMcpLog`.

Out of scope

- Listing all workdirs (out of v0 scope; the agent scans `<vault>/.jim/imports/` via host file tools per the prompt body).

## Acceptance criteria

1. Returns `ImportState` exactly as defined in [`context.md`](../../context.md) §Glossary + FR-14: `jimApiVersion`, `slug`, `csvPath`, `workdir`, `phase`, `classifyCursor?`, `lastError?`, `startedAt`, `updatedAt` (FR-14).
2. Missing workdir → `-32012 workdir-missing` (FR-14, FR-19).
3. Malformed `state.md` (missing fenced block, invalid YAML) → `-32602 invalid-input` with `data.details.parseError`.
4. Read does not mutate any file (idempotent).

## Dependencies

- F05 — `readState`.
- F03, F04 — auth + logging.

## Implementation notes

- Tool at `src/mcp/tools/importState.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- Pure delegation. See [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md) Single-Responsibility — keep this thin.

## Open questions

- None.
