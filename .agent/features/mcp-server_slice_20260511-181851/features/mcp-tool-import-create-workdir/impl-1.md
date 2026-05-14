# Impl iteration 1 — F09 mcp-tool-import-create-workdir

## Summary

Thin delegation tool over F05. `src/mcp/tools/importWorkdir.ts` Zod-validates `{ vaultRelCsvPath }`, calls `createWorkdir` with an injected clock, and returns `{ slug, absWorkdir, vaultRelWorkdir }`. Inherits F05's path-traversal guard, suffix collision retry, and `state.md` seed (`phase: init`). Registered in `main.ts`.

## Files touched

- `src/mcp/tools/importWorkdir.ts` — new tool.
- `src/main.ts` — `registerImportCreateWorkdirTool` wired.

## Tests added or updated

- `tests/unit/mcp/tools.importWorkdir.test.ts` (7): out-of-vault → `-32016`, deterministic slug, `-2`/`-3` collision suffix, seeded `state.md` shape (`phase: init`, full field set, timestamps), invoke.start+ok logs, malformed input → `-32602`, name constant.

## Deviations

None.

## Assumptions

- Clock injection (`deps.clock`) for testing; default `() => new Date()`.

## Open questions

None.
