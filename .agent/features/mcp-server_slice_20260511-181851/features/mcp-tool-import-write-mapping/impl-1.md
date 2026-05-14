# Impl iteration 1 — F10

Added `ImportMappingSchema` (+ `AmountSignSchema`, `ImportMappingCsvFieldsSchema`) to `src/mcp/schemas.ts` with a `superRefine` that requires `splitCredit` whenever `amountSign === 'split-credit-debit'` and `csvFields.amount` whenever `amountSign` is `as-is` / `invert`. `src/mcp/tools/importMapping.ts` validates input, requires the workdir to exist (`-32012 workdir-missing` otherwise), surfaces every Zod issue under `data.details` (`-32011 mapping-invalid`), cross-checks referenced CSV headers against `profile.json` when present, writes `mapping.json` atomically via F05, and bumps `state.md` to `phase: map` with a fresh `updatedAt`. Registered in `main.ts`.

Files: `src/mcp/schemas.ts`, `src/mcp/tools/importMapping.ts`, `src/main.ts`, `src/mcp/index.ts`.

Tests: `tests/unit/mcp/tools.importMapping.test.ts` (9): happy path bump, Zod reject, split-credit refinement, unknown-header cross-check, header-skip when no profile, missing workdir → -32012, last-write-wins overwrite + updatedAt, top-level invalid-input -32602, name constant.

Deviations: none. Assumptions: `defaultCurrency` accepted case-insensitively (Zod regex `/i`). Open questions: header-existence check for `defaultAccount` / `defaultCurrency` deferred (default v0 per feature.md).
