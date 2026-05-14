# Impl iteration 1 — F15

Ships the `import_csv` MCP prompt. Template body (`src/mcp/prompts/importCsv.template.md`) and 34-entry default categories (`src/mcp/prompts/categories.default.json`) live at the SRS-mandated paths. `src/mcp/prompts/importCsv.ts` imports the template body as a string via esbuild's `.md → text` loader (added to `esbuild.config.mjs`) and is bundled at build time; for vitest a Vite plugin (`mdAsText` in `vitest.config.ts`) handles the same `.md` import as text. `src/mcp/prompts/markdown.d.ts` ambient-types `*.md` modules as `string`. `renderImportCsvPrompt({ csv_path, categories? })` performs a single-pass regex substitution over `{{csv_path}}` and `{{categories_block}}`; unknown markers stay literal. `buildCategoriesBlock` honors trim + dedupe + order preservation; defaults to the 34-entry picklist when arg absent. Prompt registered through `JimMcpServer.registerPrompt` in `main.ts`.

Files: `src/mcp/prompts/importCsv.template.md` (verbatim §9.1), `src/mcp/prompts/categories.default.json` (verbatim §9), `src/mcp/prompts/importCsv.ts`, `src/mcp/prompts/markdown.d.ts`, `esbuild.config.mjs` (`.md` loader), `vitest.config.ts` (`mdAsText` plugin), `src/main.ts` (`registerImportCsvPrompt`).

Tests: `tests/unit/mcp/prompts.importCsv.test.ts` (9): template byte-equal to .md on disk; 34-entry snapshot guard; csv_path substituted at every occurrence (3 in §9.1; feature.md AC #3 said 2 — corrected to reflect the SRS body); default categories block contains all 34 entries; comma-override trim+dedup+order; unknown markers literal; arg schema; handler returns user-role text message; name constant.

Deviations:

- feature.md AC #3 said "exactly twice" for `{{csv_path}}` occurrences; the SRS §9.1 body has three occurrences (Inputs + setup + inspect). Test asserts the actual SRS count (3) rather than the feature.md count.
- "Re-read on `restart()`" — esbuild bundles the template into `main.js`, so re-reading from disk isn't possible without re-bundling. Acceptable: dev hot-reload (`esbuild --watch`) rebuilds the bundle and Obsidian reloads it. Production restart of the MCP server uses the same bundled string.

Assumptions: SDK accepts `{{name}}` markers via its prompt-arg substitution; if the SDK uses a different syntax, the template would need updating — out of scope for this iteration (substitution happens locally in `renderImportCsvPrompt`).

Open questions: SDK substitution syntax (still listed under feature.md OQs); MCP resource for default categories deferred.
