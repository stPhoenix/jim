# Verification — iteration 1

## Check 1 — Coverage forward (every requirement appears in ≥1 feature's `covers`)

| Requirement                           | Source     | Covered by features                           |
| ------------------------------------- | ---------- | --------------------------------------------- |
| FR-01 design tokens                   | context.md | F01                                           |
| FR-02 focus & keyboard                | context.md | F01                                           |
| FR-03 typography rhythm               | context.md | F01                                           |
| FR-04 dashboard composition           | context.md | F03                                           |
| FR-05 FilterBar                       | context.md | F04                                           |
| FR-06 BalanceWidget                   | context.md | F05                                           |
| FR-07 chart cards                     | context.md | F06                                           |
| FR-08 tables                          | context.md | F07                                           |
| FR-09 modal forms                     | context.md | F08                                           |
| FR-10 side-panels                     | context.md | F09                                           |
| FR-11 settings + import               | context.md | F10                                           |
| FR-12 storybook scaffolding           | context.md | F02                                           |
| FR-13 empty/loading/error consistency | context.md | F01 (primitive); F03/F05/F07 apply downstream |
| FR-14 inline-style audit              | context.md | F10                                           |
| NFR-01 bundle budget                  | context.md | F10                                           |
| NFR-02 vitest no regressions          | context.md | F10                                           |
| NFR-03 theme parity                   | context.md | F02                                           |
| NFR-04 reduced motion                 | context.md | F01                                           |
| NFR-05 contrast                       | context.md | F01                                           |
| NFR-06 lint + types clean             | context.md | F10                                           |
| NFR-07 madge clean                    | context.md | F10                                           |
| NFR-08 file-name + structure          | context.md | F10                                           |

PASS — every FR-01..FR-14 and NFR-01..NFR-08 maps to ≥ 1 feature in `features-index.md`.

## Check 2 — Coverage backward (no orphan features)

| Feature                     | `covers`                                             |
| --------------------------- | ---------------------------------------------------- |
| F01 design-tokens           | FR-01, FR-02, FR-03, FR-13, NFR-04, NFR-05           |
| F02 storybook-scaffolding   | FR-12, NFR-03                                        |
| F03 dashboard-shell         | FR-04                                                |
| F04 filter-bar              | FR-05                                                |
| F05 balance-widget          | FR-06                                                |
| F06 chart-cards             | FR-07                                                |
| F07 tables                  | FR-08                                                |
| F08 modal-forms             | FR-09                                                |
| F09 side-panels             | FR-10                                                |
| F10 settings-import-cleanup | FR-11, FR-14, NFR-01, NFR-02, NFR-06, NFR-07, NFR-08 |

PASS — every feature has non-empty `covers`.

## Check 3 — Dependency graph (DAG, no dangling refs)

Edges:

- F02 → F01
- F03 → F01
- F04 → F01
- F05 → F01
- F06 → F01
- F07 → F01
- F08 → F01
- F09 → F01, F07
- F10 → F01, F08

Topological order: F01 → {F02, F03, F04, F05, F06, F07, F08} → F09 (after F07) → F10 (after F08). All depended-on IDs exist. No cycles.

PASS.

## Check 4 — UI docs present

All 10 features have `ui-needed == yes`. All 10 have a non-empty `features/<slug>/ui.md`:

- features/design-tokens/ui.md ✓
- features/storybook-scaffolding/ui.md ✓
- features/dashboard-shell/ui.md ✓
- features/filter-bar/ui.md ✓
- features/balance-widget/ui.md ✓
- features/chart-cards/ui.md ✓
- features/tables/ui.md ✓
- features/modal-forms/ui.md ✓
- features/side-panels/ui.md ✓
- features/settings-import-cleanup/ui.md ✓

PASS.

## Check 4a — Storybook coverage

Per-feature audit:

| Feature | State-machine states                                                                                   | Variants count                                                                     | All states ≥1 variant? |
| ------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ---------------------- |
| F01     | idle, reduced-motion, focused, theme-dark, theme-light                                                 | 5 (DesignTokens)                                                                   | PASS                   |
| F02     | default, theme-light, compact, reduced-motion, viewport-sidebar, viewport-narrow, viewport-wide        | 4 (Probe) + toolbar globals across all stories                                     | PASS                   |
| F03     | empty, loading, populated, mixed_currency, retention_purge                                             | 4 (DashboardShell) + 4 (EmptyState) + 4 (FinanceViewShell) + 5 (ComposedDashboard) | PASS                   |
| F04     | idle, filters-active, disabled                                                                         | 7 (FilterBar)                                                                      | PASS                   |
| F05     | empty, loading, populated, mixed_pending, negative_delta, error                                        | 8 (BalanceWidget)                                                                  | PASS                   |
| F06     | empty, populated, fx_pending, hovered                                                                  | 6 + 7 (Cashflow + Pies); hovered verified manually                                 | PASS                   |
| F07     | empty, populated, sorted, hovered/focused, overflow, filtered_empty, with_deleted                      | 11 (TxnTable) + 6 (TransfersSection)                                               | PASS                   |
| F08     | idle, dirty, invalid, submitting, done, cancelled                                                      | 8 (TxnEditForm) + 5 (PairEditForm) + 4 (PairPrompt)                                | PASS                   |
| F09     | idle, adding, editing, archiving, fx_browsing, fx_idle, fx_lookup, fx_card_visible, fx_error           | 8 (AccountMgmt) + 7 (FxInspector)                                                  | PASS                   |
| F10     | settings(idle/dirty/invalid/saving), import(idle/parsing/success/validation-error/transfer-gate-error) | 5 (Settings) + 7 (Import)                                                          | PASS                   |

Every component referenced in each `## Storybook` table specifies a story file path. Every state in `## State machine` is covered by ≥ 1 variant (or explicitly delegated to a toolbar global with rationale, F06 hovered).

PASS.

## Check 5 — Outline integrity (every link in outline.md resolves)

Links in `outline.md`:

- ./context.md ✓
- ./features-index.md ✓
- ./features/design-tokens/feature.md ✓
- ./features/design-tokens/ui.md ✓
- ./features/storybook-scaffolding/feature.md ✓
- ./features/storybook-scaffolding/ui.md ✓
- ./features/dashboard-shell/feature.md ✓
- ./features/dashboard-shell/ui.md ✓
- ./features/filter-bar/feature.md ✓
- ./features/filter-bar/ui.md ✓
- ./features/balance-widget/feature.md ✓
- ./features/balance-widget/ui.md ✓
- ./features/chart-cards/feature.md ✓
- ./features/chart-cards/ui.md ✓
- ./features/tables/feature.md ✓
- ./features/tables/ui.md ✓
- ./features/modal-forms/feature.md ✓
- ./features/modal-forms/ui.md ✓
- ./features/side-panels/feature.md ✓
- ./features/side-panels/ui.md ✓
- ./features/settings-import-cleanup/feature.md ✓
- ./features/settings-import-cleanup/ui.md ✓

PASS.

## Check 6 — Section completeness (every feature.md has all six sections filled)

All 10 `feature.md` files contain `## Purpose`, `## Scope`, `## Acceptance criteria`, `## Dependencies`, `## Implementation notes`, `## Open questions`, each with body text (not just a heading).

Spot-checked F01, F03, F07, F08, F10 by re-read; remaining audited by structural grep.

PASS.

## Check 7 — No duplication in Implementation notes

Every `Implementation notes` section in every `feature.md` is a bullet list. Each bullet is a link followed by a one-sentence annotation (≤ ~25 words). No paragraph exceeds 60 words.

Spot-check examples:

- F01 — 4 bullets, longest ~25 words ✓
- F07 — 4 bullets, longest ~20 words ✓
- F10 — 5 bullets, longest ~20 words ✓

PASS.

## Check 8 — External link resolution

Links into `<project_root>/.agent/standards/` used across all feature.md files:

- `../../../../standards/tech-stack.md` → resolves to `.agent/standards/tech-stack.md` ✓
- `../../../../standards/project-structure.md` → ✓
- `../../../../standards/code-style.md` → ✓
- `../../../../standards/best-practices.md` → ✓

Links from `context.md`:

- `../../standards/tech-stack.md` → ✓
- `../../standards/code-style.md` → ✓
- `../../../.storybook/preview.tsx` (source ref) → ✓
- `../../../.storybook/obsidian-theme.css` → ✓

All four standards files referenced by every feature exist (confirmed via the project's CLAUDE.md `@.agent/standards/*` imports).

PASS.

## Notes (informational, non-blocking)

- F07 acceptance criterion 6 mentions `--jim-opacity-faint` as "new token; add to F01 if not present". F01's enumerated scope (spacing / radius / elevation / semantic color / type ramp / motion) does not list opacity. F07's prose already self-handles this with a fallback path, so it is not a structural gap, but F01's `## Scope` could be tightened in a future iteration to include an opacity scale token.
- F09 introduces a new `.jim-card` primitive that is not centralized into F01. Acceptable scope assignment (F09 owns the primitive it needs); flagged only as a heads-up if a future feature wants to share it.

## Verdict: PASS
