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
src/charts/              Pie + cashflow data shaping; chart theme tokens (Obsidian CSS vars); colour palette catalogue + per-rank/category helpers.
src/csv/                 papaparse wrapper + Zod row schema + sample-CSV constant.
src/db/                  sql.js bootstrap, FinanceDb wrapper, migrations, debounced flush.
src/format/              Locale-aware amount/date formatters.
src/fx/                  FxProvider abstraction (Frankfurter), FxCache (sqlite), FxConverter, backfill.
src/import/              CSV import pipeline orchestration (validate → dedup → insert → backfill FX).
src/logging/             Logger + VaultFileSink + redaction; rotated log files under .jim/logs/.
src/openingBalances/     Opening-balances adapter + types.
src/retention/           Soft-delete retention sweep (purge rows older than configured days).
src/runtime/             Plugin-runtime glue (FinanceView, settings tab wiring, ribbon).
src/state/               Zustand stores (filters, UI flags, notifications) + date-range resolver.
src/testing/             Shared fixture factories for Storybook stories (not shipped).
src/transactions/        Transactions adapter + types + computeTxnId hashing.
src/transfers/           Transfer-pair classification, edit ops, row shaping.
src/types/               Cross-cutting type aliases (e.g. Result).
src/ui/                  React UI; mounted by FinanceView/Modal hosts. Subtree below.
src/util/                Generic helpers (debounce, fuzzy string matcher).
```

## src/ui/

```
src/ui/FinanceViewShell.tsx        Wrapper used as the FinanceView mount point.
src/ui/SettingsTabShell.tsx        Settings panel React tree (mounted into PluginSettingTab).
src/ui/ComposedDashboard.stories.tsx  Composed dashboard story: DashboardShell with all widgets
                                      mounted in slots from inline fixtures (populated/empty/loading/
                                      mixed-currency variants).
src/ui/ImportWorkflow.stories.tsx  Simulated CSV import workflow: idle/parsing/success/validation-error/
                                   transfer-gate-error stages with mock Notice + status bar.
src/ui/*.stories.tsx               Storybook stories for shells.

src/ui/dashboard/                  Dashboard composition: DashboardShell, FilterBar, FinanceViewBody, EmptyState.
src/ui/widgets/                    Read-only widgets: BalanceWidget, BalanceCard, Pies, CashflowWidget,
                                   TxnTable, TransfersSection, NotificationsPanel.
src/ui/modals/                     Modal hosts + forms: TxnEditModal/Form, TransferPairPrompt/EditModal/Form,
                                   AccountMgmtModal/Panel, FxInspectorModal/Panel + txnFormSchema.
src/ui/foundations/                Design-system primitives: DesignTokens (spacing/colour/typography swatches)
                                   + ScaffoldingProbe (runtime probe asserting `.jim-root` scope is mounted).
```

Stories sit beside their component (`Foo.tsx` + `Foo.stories.tsx`).

## tests/

```
tests/mocks/             Test doubles (e.g. obsidian module shim, msw FX server).
tests/unit/              Unit tests, mirror tree of src/ — one folder per src/<concern>.
```
