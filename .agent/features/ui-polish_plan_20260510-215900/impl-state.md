# Impl state — ui-polish_plan_20260510-215900

Started: 2026-05-10T22:13:58+03:00
Input mode: workspace
Project root: /home/bs/PycharmProjects/jim
Entry points:

- src/main.ts

Storybook:
Config: .storybook/main.ts
Preview: .storybook/preview.tsx
Stories glob: src/\*_/_.stories.@(ts|tsx|mdx)
Stories source root: src
Project stylesheet: src/styles.css

| #   | Feature id | Slug                    | Iter | Phase            | Status | Note                                                                                          | Artifacts                                        |
| --- | ---------- | ----------------------- | ---- | ---------------- | ------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1   | F01        | design-tokens           | 1    | impl             | done   | Token catalogue, focus-visible, skeleton, hex/rgba migration, DesignTokens story.             | features/design-tokens/impl-1.md                 |
| 2   | F01        | design-tokens           | 1    | qa               | done   | typecheck/lint/test/build all PASS; bundle 804.7 KB.                                          | features/design-tokens/qa-1.md                   |
| 3   | F01        | design-tokens           | 1    | compliance       | done   | PASS — 10 ACs, 10 scope bullets, all 4 QA gates.                                              | features/design-tokens/compliance-1.md           |
| 4   | F01        | design-tokens           | 1    | feature-complete | done   | F01 shipped.                                                                                  | —                                                |
| 5   | F02        | storybook-scaffolding   | 1    | impl             | done   | Light stub, 4 globals, decorator, viewport presets, probe.                                    | features/storybook-scaffolding/impl-1.md         |
| 6   | F02        | storybook-scaffolding   | 1    | qa               | done   | typecheck/lint/test/build all PASS.                                                           | features/storybook-scaffolding/qa-1.md           |
| 7   | F02        | storybook-scaffolding   | 1    | compliance       | done   | PASS — 7 ACs, scope coverage clean.                                                           | features/storybook-scaffolding/compliance-1.md   |
| 8   | F02        | storybook-scaffolding   | 1    | feature-complete | done   | F02 shipped.                                                                                  | —                                                |
| 9   | F03        | dashboard-shell         | 1    | impl             | done   | EmptyState icon+cta, DashboardShell loading+hasAnyData, .jim-widget-skeleton, tokenised gaps. | features/dashboard-shell/impl-1.md               |
| 10  | F03        | dashboard-shell         | 1    | qa               | done   | All 4 gates PASS; bundle 808.9 KB (+4.2 KB from lucide Inbox).                                | features/dashboard-shell/qa-1.md                 |
| 11  | F03        | dashboard-shell         | 1    | compliance       | done   | PASS — 7 ACs, scope coverage clean.                                                           | features/dashboard-shell/compliance-1.md         |
| 12  | F03        | dashboard-shell         | 1    | feature-complete | done   | F03 shipped.                                                                                  | —                                                |
| 13  | F04        | filter-bar              | 1    | impl             | done   | Action hierarchy, currency badge, chip states, sidebar wrap, 7 stories.                       | features/filter-bar/impl-1.md                    |
| 14  | F04        | filter-bar              | 1    | qa               | done   | All 4 gates PASS; bundle 809.7 KB.                                                            | features/filter-bar/qa-1.md                      |
| 15  | F04        | filter-bar              | 1    | compliance       | done   | PASS — 6 ACs, scope clean.                                                                    | features/filter-bar/compliance-1.md              |
| 16  | F04        | filter-bar              | 1    | feature-complete | done   | F04 shipped.                                                                                  | —                                                |
| 17  | F05        | balance-widget          | 1    | impl             | done   | Hero KPI, trend arrow, per-account list, skeleton.                                            | features/balance-widget/impl-1.md                |
| 18  | F05        | balance-widget          | 1    | qa               | done   | All 4 gates PASS; bundle 811.8 KB.                                                            | features/balance-widget/qa-1.md                  |
| 19  | F05        | balance-widget          | 1    | compliance       | done   | PASS — 6 ACs.                                                                                 | features/balance-widget/compliance-1.md          |
| 20  | F05        | balance-widget          | 1    | feature-complete | done   | F05 shipped.                                                                                  | —                                                |
| 21  | F06        | chart-cards             | 1    | impl             | done   | Shared chart-card shell, tokenised theme, footnote, 13 stories.                               | features/chart-cards/impl-1.md                   |
| 22  | F06        | chart-cards             | 1    | qa               | done   | All 4 gates PASS; bundle 813.0 KB.                                                            | features/chart-cards/qa-1.md                     |
| 23  | F06        | chart-cards             | 1    | compliance       | done   | PASS — 6 ACs.                                                                                 | features/chart-cards/compliance-1.md             |
| 24  | F06        | chart-cards             | 1    | feature-complete | done   | F06 shipped.                                                                                  | —                                                |
| 25  | F07        | tables                  | 1    | impl             | done   | .jim-table base, aria-sort, keyboard rows, action cluster, overflow gradient, density.        | features/tables/impl-1.md                        |
| 26  | F07        | tables                  | 1    | qa               | done   | All 4 gates PASS; bundle 814.1 KB.                                                            | features/tables/qa-1.md                          |
| 27  | F07        | tables                  | 1    | compliance       | done   | PASS — 7 ACs.                                                                                 | features/tables/compliance-1.md                  |
| 28  | F07        | tables                  | 1    | feature-complete | done   | F07 shipped.                                                                                  | —                                                |
| 29  | F08        | modal-forms             | 1    | impl             | done   | Shared header/footer grammar, aria-described errors, required indicator.                      | features/modal-forms/impl-1.md                   |
| 30  | F08        | modal-forms             | 1    | qa               | done   | All 4 gates PASS; bundle 816.0 KB.                                                            | features/modal-forms/qa-1.md                     |
| 31  | F08        | modal-forms             | 1    | compliance       | done   | PASS — 7 ACs.                                                                                 | features/modal-forms/compliance-1.md             |
| 32  | F08        | modal-forms             | 1    | feature-complete | done   | F08 shipped.                                                                                  | —                                                |
| 33  | F09        | side-panels             | 1    | impl             | done   | .jim-panel-section, .jim-card, ledger as .jim-table, archived badge.                          | features/side-panels/impl-1.md                   |
| 34  | F09        | side-panels             | 1    | qa               | done   | All 4 gates PASS; bundle 818.6 KB.                                                            | features/side-panels/qa-1.md                     |
| 35  | F09        | side-panels             | 1    | compliance       | done   | PASS — 6 ACs.                                                                                 | features/side-panels/compliance-1.md             |
| 36  | F09        | side-panels             | 1    | feature-complete | done   | F09 shipped.                                                                                  | —                                                |
| 37  | F10        | settings-import-cleanup | 1    | impl             | done   | Settings form grammar, ImportWorkflow re-skin, inline-style sweep.                            | features/settings-import-cleanup/impl-1.md       |
| 38  | F10        | settings-import-cleanup | 1    | qa               | done   | typecheck/lint/format/madge/test/build/inline-sweep all PASS; bundle 819.4 KB.                | features/settings-import-cleanup/qa-1.md         |
| 39  | F10        | settings-import-cleanup | 1    | compliance       | done   | PASS — 12 ACs across surface + final gate.                                                    | features/settings-import-cleanup/compliance-1.md |
| 40  | F10        | settings-import-cleanup | 1    | feature-complete | done   | F10 shipped. Workspace polish complete.                                                       | —                                                |
| 41  | —          | —                       | 1    | workspace-audit  | done   | clean — 0 orphans, 0 stubs, 0 stories-missing, stylesheet wiring ok.                          | —                                                |
