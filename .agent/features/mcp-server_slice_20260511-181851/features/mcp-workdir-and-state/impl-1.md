# Impl iteration 1 — F05 mcp-workdir-and-state

## Summary

Built `src/mcp/workdir.ts` + `src/mcp/schemas.ts`. The schemas module defines `IMPORT_PHASES` (literal union of nine phases) and the `ImportState` Zod schema covering every field FR-14 names (`jimApiVersion`, `slug`, `csvPath`, `workdir`, `phase`, `classifyCursor?`, `lastError?`, `startedAt`, `updatedAt`). The workdir module ships path-traversal guard (`resolveVaultPath`), deterministic slug minting (`slugFor`), idempotent workdir creation with `-N` suffix retry (`createWorkdir`), atomic structured-file writes via temp + rename (`writeStructured`), append-only classifications helper (`appendClassifications`), and parse/render of the fenced ` ```jim-state ` machine block inside `state.md` (`readState`, `writeState`) that preserves any agent-authored free-text trailer.

## Files touched

- `src/mcp/schemas.ts` — new `ImportStateSchema` + `IMPORT_PHASES` + `ImportClassifyCursorSchema`.
- `src/mcp/workdir.ts` — new module: path resolver, slug minter, workdir creator, atomic writes, state parse/render, classifications appender.
- `src/mcp/index.ts` — re-exports.

## Tests added or updated

- `tests/unit/mcp/workdir.test.ts` (20 cases):
  - `resolveVaultPath` rejects `..`, `../etc`, `/etc/passwd`, `vault/../escape`, `C:\...`, empty; accepts `./safe`, `safe/sub`, `imports/bank.csv`.
  - `slugFor` deterministic `<kebab>-<yyyy-mm-dd-HHMMSS>` from any locale (UTC slice).
  - `createWorkdir` seeds `state.md` with `phase: init` + ISO timestamps; uses `-2` / `-3` suffix on collision; rejects out-of-vault CSV paths.
  - `writeStructured` emits `write-temp → flush → rename` in order; cleans up `.tmp`; overwrites existing files.
  - `appendClassifications` creates the file on first call, appends on subsequent calls.
  - `readState` + `writeState` round-trip the fenced block; trailer preserved; cursor + phase round-trip; `updatedAt` bumped.
  - `parseStateMarkdown` rejects malformed blocks with `McpFsError`.
  - `readState` of a missing workdir surfaces `-32012 workdir-missing`.
  - `ImportStateSchema.safeParse` accepts the canonical seeded shape.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- Replaced `date-fns` `format` with manual ISO slicing for the slug timestamp (`yyyy-MM-dd-HHmmss`). `date-fns/format` uses local-time fields and produced non-deterministic slugs across timezones; the test suite caught it.
- Atomic write does not use a real `fsync` (Obsidian adapter does not expose one; OQ-02 default was "fall back to read-back validation"). Implementation calls `stat()` after rename + after append as the durability checkpoint.

## Assumptions

- The fenced block uses a minimal `key: value` YAML subset, with `classifyCursor` rendered inline as `row: <n>, total: <n>` — matches feature.md default.
- Trailer preservation: anything outside the `` ```jim-state ` ` … `` ``` ` ` ` fence is kept verbatim across rewrites.
- `JIM_MCP_API_VERSION` from F04 is the canonical version stamped into newly-created state files.

## Open questions

- Free-text trailer authoring (`plan.md`, `decisions.md`) remains agent-owned per FR-18; Jim does not generate it.
- Symlink traversal is not exercised — Obsidian vault adapter does not surface symlinks; if a host vault adds them externally, the guard relies on `posix.normalize` segment checks.
