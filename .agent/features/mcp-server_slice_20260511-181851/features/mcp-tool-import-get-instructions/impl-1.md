# Impl iteration 1 — F16

`src/mcp/tools/importInstructions.ts` returns the F15-cached `getTemplateBody()` as `{ instructions }`. With `slug` and an existing workdir it appends `\n\n## Resume state\n\n` followed by the fenced `jim-state` block rendered via F05's `renderStateMarkdown(state, null)`. Missing workdir → base body + warning line `> jim-state: workdir <slug> not found` (feature.md default).

Files: `src/mcp/tools/importInstructions.ts`, `src/main.ts` (`registerImportGetInstructionsTool`).

Tests: `tests/unit/mcp/tools.importInstructions.test.ts` (6): no-slug returns F15 template byte-equal; with slug appends fenced jim-state; missing workdir → warning; base text substitutes the same way as F15 prompt; malformed input → -32602; name constant.

Deviations: none. Open questions: none beyond feature.md default.
