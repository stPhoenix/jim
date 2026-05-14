# Compliance iteration 1 — F11

- AC1 unknown-category whole-batch reject -32017 + offending rows: PASS (test `:95`).
- AC2 upsert by rowIndex (second batch overrides): PASS (test `:117`).
- AC3 written/totalRecorded semantics: PASS (test `:131`).
- AC4 durable order (write-temp → rename → stat): PASS (test `:144`). F05's `writeStructured` calls `write` on tmp, `rename` to final, and `appendClassifications` (not used here) stats; per-call durability checkpoint asserted.
- AC5 missing workdir → -32012: PASS (test `:158`).
- AC6 invalid Classification shape → -32602: PASS (test `:167`).
- AC7 empty items → ok 0 + existing total: PASS (test `:175`).

Scope coverage: all bullets satisfied.
Out-of-scope audit: clean.
Integration gate: PASS (`registerImportWriteClassificationsTool` imported by `src/main.ts`; `categoriesExistingExec` reused for the validation universe).
Stub-body gate: PASS.
Storybook coverage gate: skipped.
QA aggregate: PASS.

## Verdict: PASS
