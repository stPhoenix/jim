# State — ui-polish plan 20260510-215900

| #   | Phase                          | Iteration | Status | Note                                                                                     | Output docs                                 |
| --- | ------------------------------ | --------- | ------ | ---------------------------------------------------------------------------------------- | ------------------------------------------- |
| 1   | analyze                        | 1         | done   | Captured scope, 14 FRs, 8 NFRs, 5 open questions from inline prose + repo inspection.    | context.md                                  |
| 2   | slice                          | 1         | done   | 10 features, F01 foundation + 8 surface polishes + F10 final gate; every FR/NFR covered. | features-index.md                           |
| 3   | detail:design-tokens           | 1         | done   | Foundation tokens, focus, type ramp, motion, skeleton.                                   | features/design-tokens/feature.md           |
| 4   | ui:design-tokens               | 1         | done   | Token catalogue Storybook page + state machine.                                          | features/design-tokens/ui.md                |
| 5   | detail:storybook-scaffolding   | 1         | done   | Theme toggle, viewport, light stub, density global.                                      | features/storybook-scaffolding/feature.md   |
| 6   | ui:storybook-scaffolding       | 1         | done   | Scaffolding state diagram + probe story.                                                 | features/storybook-scaffolding/ui.md        |
| 7   | detail:dashboard-shell         | 1         | done   | Stable grid skeleton across states, EmptyState grammar.                                  | features/dashboard-shell/feature.md         |
| 8   | ui:dashboard-shell             | 1         | done   | Layout + state machine + 4 component stories.                                            | features/dashboard-shell/ui.md              |
| 9   | detail:filter-bar              | 1         | done   | Chip states, label affordance, sidebar wrap, action hierarchy.                           | features/filter-bar/feature.md              |
| 10  | ui:filter-bar                  | 1         | done   | Layout, state machine, 7 variants.                                                       | features/filter-bar/ui.md                   |
| 11  | detail:balance-widget          | 1         | done   | KPI hierarchy, delta tokens, rate-pending pill, skeleton.                                | features/balance-widget/feature.md          |
| 12  | ui:balance-widget              | 1         | done   | Hero KPI layout + state machine + 8 variants.                                            | features/balance-widget/ui.md               |
| 13  | detail:chart-cards             | 1         | done   | Shared chart-card shell, themed Recharts, accessible legend.                             | features/chart-cards/feature.md             |
| 14  | ui:chart-cards                 | 1         | done   | Card layout + state machine + 13 variants.                                               | features/chart-cards/ui.md                  |
| 15  | detail:tables                  | 1         | done   | Shared .jim-table base, density, keyboard rows, overflow shadow.                         | features/tables/feature.md                  |
| 16  | ui:tables                      | 1         | done   | Table layout + state machine + 17 variants.                                              | features/tables/ui.md                       |
| 17  | detail:modal-forms             | 1         | done   | Shared form grammar across 3 modal forms.                                                | features/modal-forms/feature.md             |
| 18  | ui:modal-forms                 | 1         | done   | Form layout + state machine + 17 variants.                                               | features/modal-forms/ui.md                  |
| 19  | detail:side-panels             | 1         | done   | .jim-panel-section, .jim-card, reuse .jim-table base.                                    | features/side-panels/feature.md             |
| 20  | ui:side-panels                 | 1         | done   | Layout + state machine + 15 variants.                                                    | features/side-panels/ui.md                  |
| 21  | detail:settings-import-cleanup | 1         | done   | Form grammar for settings, .jim-import-\* classes, final-gate ACs.                       | features/settings-import-cleanup/feature.md |
| 22  | ui:settings-import-cleanup     | 1         | done   | Settings + import layouts + 12 variants.                                                 | features/settings-import-cleanup/ui.md      |
| 23  | verify                         | 1         | done   | All 8 checks PASS; 2 informational notes (non-blocking).                                 | verification-1.md                           |
