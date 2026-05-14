# Impl iteration 1 — F11

`src/mcp/tools/importClassifications.ts` upserts per-row classifications into `classifications.jsonl`. Reads existing file into a `Map<rowIndex, Classification>`, validates every batched `category` against `allowedCategories ∪ categories_existing()` (categories_existing injected via dep so the tool stays decoupled from `FinanceDb`), rejects the whole batch on any miss with `-32017 unknown-category` listing the offending `{ rowIndex, category }` rows, then merges + sorts + writes atomically through F05's `writeStructured` (temp + rename + stat as the durability checkpoint). Bumps `state.md` to `phase: classify`. Empty `items` short-circuits without touching disk. `ClassificationSchema` added to `src/mcp/schemas.ts`.

Files: `src/mcp/schemas.ts`, `src/mcp/tools/importClassifications.ts`, `src/main.ts` (wiring), `src/mcp/index.ts`.

Tests: `tests/unit/mcp/tools.importClassifications.test.ts` (9): happy-path upsert + state bump; whole-batch reject -32017 with offenders; upsert override on second batch; written/totalRecorded semantics; durable order (temp write → rename → stat); missing workdir -32012; invalid shape -32602; empty items ok; name constant.

Deviations: none. Assumptions: existing `classifications.jsonl` lines that fail `ClassificationSchema.safeParse` are skipped silently — fresh writes always reflect a clean state. Open questions: streaming for very large batches deferred (default v0).
