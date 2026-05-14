# Impl iteration 1 — F14

Thin delegation tool. `src/mcp/tools/importState.ts` Zod-validates `{ slug }` and forwards to F05's `readState`. Wired into main.ts.

Files: `src/mcp/tools/importState.ts`, `src/main.ts`.

Tests: `tests/unit/mcp/tools.importState.test.ts` (6): happy path; missing workdir → -32012; malformed state.md → -32602; handler malformed input → -32602; read is non-mutating; name constant.

Deviations: none. Assumptions/Open questions: none.
