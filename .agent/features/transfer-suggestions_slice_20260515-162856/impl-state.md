# Impl state — transfer-suggestions_slice_20260515-162856

Started: 2026-05-15T16:43:09+03:00
Input mode: workspace
Project root: /home/bs/PycharmProjects/jim
Entry points:
- src/main.ts

Storybook:
  Config: .storybook/main.ts
  Preview: .storybook/preview.tsx
  Stories glob: src/**/*.stories.@(ts|tsx|mdx)
  Stories source root: src
  Project stylesheet: src/styles.css

| # | Feature id | Slug | Iter | Phase | Status | Note | Artifacts |
|---|------------|------|------|-------|--------|------|-----------|
| 1 | F01 | suggestion-heuristic | 1 | impl | done | Pure heuristic + hints module + 28 tests | features/suggestion-heuristic/impl-1.md |
| 2 | F01 | suggestion-heuristic | 1 | qa | done | AC9 test fails (last4 hint wiring inverted) | features/suggestion-heuristic/qa-1.md |
| 3 | F01 | suggestion-heuristic | 1 | compliance | done | FAIL — AC9 wiring gap | features/suggestion-heuristic/compliance-1.md |
| 4 | F01 | suggestion-heuristic | 2 | impl | done | One-line fix to last4 hint counterparty wiring | features/suggestion-heuristic/impl-2.md |
| 5 | F01 | suggestion-heuristic | 2 | qa | done | All 690 tests pass | features/suggestion-heuristic/qa-2.md |
| 6 | F01 | suggestion-heuristic | 2 | compliance | done | PASS | features/suggestion-heuristic/compliance-2.md |
| 7 | F01 | suggestion-heuristic | 2 | feature-complete | done | — | — |
| 8 | F02 | suggestion-window-setting | 1 | impl | done | Store + field + Storybook + settings wiring | features/suggestion-window-setting/impl-1.md |
| 9 | F02 | suggestion-window-setting | 1 | qa | done | One miscalibrated test assertion | features/suggestion-window-setting/qa-1.md |
| 10 | F02 | suggestion-window-setting | 1 | compliance | done | FAIL — miscalibrated empty-string test | features/suggestion-window-setting/compliance-1.md |
| 11 | F02 | suggestion-window-setting | 2 | impl | done | Test re-specced to documented coercion | features/suggestion-window-setting/impl-2.md |
| 12 | F02 | suggestion-window-setting | 2 | qa | done | All 700 tests pass | features/suggestion-window-setting/qa-2.md |
| 13 | F02 | suggestion-window-setting | 2 | compliance | done | PASS | features/suggestion-window-setting/compliance-2.md |
| 14 | F02 | suggestion-window-setting | 2 | feature-complete | done | — | — |
| 15 | F03 | suggestion-store | 1 | impl | done | Store + recomputer + runtime runner + 19 tests | features/suggestion-store/impl-1.md |
| 16 | F03 | suggestion-store | 1 | qa | done | 720/720 tests pass | features/suggestion-store/qa-1.md |
| 17 | F03 | suggestion-store | 1 | compliance | done | PASS | features/suggestion-store/compliance-1.md |
| 18 | F03 | suggestion-store | 1 | feature-complete | done | — | — |
| 19 | F04 | link-transfer-pair | 1 | impl | done | linkTransferPair helper + 10 tests | features/link-transfer-pair/impl-1.md |
| 20 | F04 | link-transfer-pair | 1 | qa | done | 730/730 tests pass | features/link-transfer-pair/qa-1.md |
| 21 | F04 | link-transfer-pair | 1 | compliance | done | PASS | features/link-transfer-pair/compliance-1.md |
| 22 | F04 | link-transfer-pair | 1 | feature-complete | done | — | — |
| 23 | F05 | suggested-transfers-panel | 1 | impl | done | Panel + row + badge + Storybook + wiring | features/suggested-transfers-panel/impl-1.md |
| 24 | F05 | suggested-transfers-panel | 1 | qa | done | 738/738 tests pass | features/suggested-transfers-panel/qa-1.md |
| 25 | F05 | suggested-transfers-panel | 1 | compliance | done | PASS | features/suggested-transfers-panel/compliance-1.md |
| 26 | F05 | suggested-transfers-panel | 1 | feature-complete | done | — | — |
| 27 | F06 | pick-other-alternates | 1 | impl | done | Alternates panel + row + store extension + Storybook | features/pick-other-alternates/impl-1.md |
| 28 | F06 | pick-other-alternates | 1 | qa | done | 750/750 tests pass | features/pick-other-alternates/qa-1.md |
| 29 | F06 | pick-other-alternates | 1 | compliance | done | PASS | features/pick-other-alternates/compliance-1.md |
| 30 | F06 | pick-other-alternates | 1 | feature-complete | done | — | — |
| 31 | — | — | — | workspace-audit | done | clean | — |
