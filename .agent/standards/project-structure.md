# Project Structure

Directory map. One-line purpose per folder. For per-file detail, read the code — annotations rot.

## Repo root

```
.agent/                  Planning artefacts, scripts, SRS, and standards docs (not shipped).
.storybook/              Storybook 10 config (main.ts, preview.tsx) + Obsidian theme CSS for previews.
src/                     Plugin source (TypeScript). See breakdown below.
tests/                   Vitest unit tests + mocks.
esbuild.config.mjs       Production + dev bundler config; emits a single main.js.
eslint.config.mjs        Flat-config ESLint with @typescript-eslint + storybook plugin.
postcss.config.cjs       PostCSS pipeline (Tailwind + autoprefixer).
tailwind.config.cjs      Tailwind config; styles scoped under `.jim-root`.
tsconfig.json            TS strict-mode settings; `@/*` alias → `src/*`.
vitest.config.ts         Vitest setup; jsdom env; alias parity with esbuild.
manifest.json            Obsidian plugin manifest (id, version, minAppVersion, isDesktopOnly).
versions.json            Obsidian compatibility map.
package.json             pnpm scripts: build, dev, typecheck, lint, format, test, storybook.
.prettierrc              Prettier config — owns formatting.
.gitignore               Ignored: node_modules, dist, storybook-static, debug logs.
```

## .agent

```
.agent/features/         /plan-feature workspaces; each timestamped slice owns its docs + impl-state.
.agent/scripts/          One-off operational scripts (e.g. precommit checklist).
.agent/srs/              Software Requirements Spec source.
.agent/standards/        Project standards (this file, code-style, best-practices, tech-stack).
```

## src/

```
src/main.ts              Plugin entry: onload/onunload, view + command + ribbon registration.
src/styles.css           Source CSS for Tailwind compilation.

src/accounts/            Accounts adapter + types (CRUD on accounts table).
src/adapters/            Cross-cutting platform adapters (vault file IO, etc.).
src/balance/             Pure balance computation + period-over-period delta.
src/categories/          Category catalogue: migration v5, seed (defaults ∪ in-use), typed adapter (list/add/rename/remove cascade + usageCount + ensureUncategorized), typed errors.
src/charts/              Pie + cashflow data shaping; chart theme tokens (Obsidian CSS vars); colour palette catalogue + per-rank/category helpers.
src/csv/                 papaparse wrapper + Zod row schema + sample-CSV constant.
src/db/                  sql.js bootstrap, FinanceDb wrapper, migrations, debounced flush.
src/format/              Locale-aware amount/date formatters.
src/fx/                  FxProvider abstraction (Frankfurter), FxCache (sqlite), FxConverter, backfill.
src/import/              CSV import pipeline orchestration (validate → dedup → insert → backfill FX).
src/logging/             Logger + VaultFileSink + redaction; rotated log files under .jim/logs/.
src/mcp/                 Local MCP server: lifecycle (runtime/server), auth + middleware, settings, port allocation, workdir/state, tools, prompts (slices + skills). Subtree below.
src/openingBalances/     Opening-balances adapter + types.
src/retention/           Soft-delete retention sweep (purge rows older than configured days).
src/runtime/             Plugin-runtime glue (FinanceView, settings tab wiring, ribbon) + transferSuggestionsRunner (debounced recompute + store push).
src/state/               Zustand stores (filters, UI flags, notifications, UI prefs persisted via plugin loadData/saveData; transferSuggestions candidate cache + session skips + focused pair; suggestionSettings window-days with persistor) + date-range resolver.
src/testing/             Shared fixture factories for Storybook stories (not shipped); includes adapter fakes (e.g. FakeCategoriesAdapter).
src/transactions/        Transactions adapter (incl. bulk update) + types + computeTxnId hashing; bulk-edit preflight (selection classification, paired-conflict detection) + commit (apply field changes, resolve transfer-pair conflicts via skip/unlink, notify).
src/transfers/           Transfer-pair classification, edit ops, row shaping; suggestion engine (suggestTransferPairs candidate generation with confidence buckets, descriptionHints keyword/account/last-4 signals, buildSuggestionTxns FX-cache enrichment to main currency).
src/types/               Cross-cutting type aliases (e.g. Result).
src/ui/                  React UI; mounted by FinanceView/Modal hosts. Subtree below.
src/util/                Generic helpers (debounce, fuzzy string matcher, secure random id).
```

## src/ui/

```
src/ui/FinanceViewShell.tsx        Wrapper used as the FinanceView mount point.
src/ui/SettingsTabShell.tsx        Settings panel React tree (mounted into PluginSettingTab).
src/ui/SuggestionWindowField.tsx   Numeric settings field (0–30) for transfer-suggestion window-days; commits via Zod schema with Notice on invalid.
src/ui/ComposedDashboard.stories.tsx  Composed dashboard story: DashboardShell with all widgets
                                      mounted in slots from inline fixtures (populated/empty/loading/
                                      mixed-currency variants).
src/ui/ImportWorkflow.stories.tsx  Simulated CSV import workflow: idle/parsing/success/validation-error/
                                   transfer-gate-error stages with mock Notice + status bar.
src/ui/*.stories.tsx               Storybook stories for shells.

src/ui/dashboard/                  Dashboard composition: DashboardShell, FilterBar, FinanceViewBody, EmptyState.
src/ui/widgets/                    Read-only widgets: BalanceWidget, BalanceCard, Pies, CashflowWidget,
                                   TxnTable, TransfersSection, NotificationsPanel; plus the collapsible
                                   CategoriesPanel (add/rename/remove with usage counts + system-row guard,
                                   persisted via uiPrefsStore); SuggestedTransfersPanel (collapsible
                                   candidate list ordered by confidence/date/amount) + SuggestedTransferRow
                                   (link/skip/pick-other) + SuggestedTransfersAlternates + AlternateRow
                                   + ConfidenceBadge (High/Medium/Low pill).
src/ui/modals/                     Modal hosts + forms: TxnEditModal/Form, TransferPairPrompt/EditModal/Form,
                                   AccountMgmtModal/Panel, FxInspectorModal/Panel, BulkEditModal/Form
                                   (multi-row category/account/type edit with paired-conflict resolution UI)
                                   + txnFormSchema + bulkEditFormSchema.
src/ui/foundations/                Design-system primitives: DesignTokens (spacing/colour/typography swatches)
                                   + ScaffoldingProbe (runtime probe asserting `.jim-root` scope is mounted).
```

Stories sit beside their component (`Foo.tsx` + `Foo.stories.tsx`).

## src/mcp/

```
src/mcp/index.ts             Public entry: exports server factory + types for plugin runtime to consume.
src/mcp/runtime.ts           Lifecycle glue: start/stop, settings wiring, logger plumbing.
src/mcp/server.ts            MCP server construction: registers tools + prompts on @modelcontextprotocol/sdk Server.
src/mcp/auth.ts              Bearer-token generation, comparison, redaction helpers.
src/mcp/authMiddleware.ts    HTTP middleware enforcing bearer token + structured error responses.
src/mcp/settings.ts          MCP-section settings shape, defaults, persistence via Plugin loadData/saveData.
src/mcp/configSnippet.ts     Generates a copy-pasteable client config snippet (URL + token redaction policy).
src/mcp/port.ts              Port allocation/probe helper (free-port discovery, validation).
src/mcp/logging.ts           MCP-scoped logger adapter (structured, redaction-aware).
src/mcp/errors.ts            Typed MCP error helpers + JSON-RPC error mapping.
src/mcp/schemas.ts           Shared Zod schemas (tool args / responses).
src/mcp/types.ts             Cross-cutting MCP types.
src/mcp/workdir.ts           Import workdir + state persistence (.jim/mcp/imports/<id>/).
src/mcp/tools/               Registered tools: csvInspect, csvHeal, importWorkdir, importMapping,
                             importPreviewMapping, importDryRun, importClassifications, importCommit,
                             importCleanupWorkdir, importState, importInstructions, categoriesExisting,
                             getInstructions, vaultInfo.
src/mcp/prompts/             Prompt assets: importCsv prompt + template, default categories JSON,
                             markdown declaration shim. Subdirs:
                               slices/   Phased import prompt slices (init, inspect, map, classify, verify,
                                         finish) + errors/healing/overview composed via slices/index.ts.
                               skills/   Bundled skills (e.g. import-csv/SKILL.md) + skill builders.
```

## tests/

```
tests/fixtures/          Static fixtures for integration tests (e.g. mcp-import sample CSV).
tests/integration/       Integration tests that exercise multiple modules end-to-end (MCP SDK + import flow).
tests/mocks/             Test doubles (e.g. obsidian module shim, msw FX server).
tests/unit/              Unit tests, mirror tree of src/ — one folder per src/<concern>.
```
