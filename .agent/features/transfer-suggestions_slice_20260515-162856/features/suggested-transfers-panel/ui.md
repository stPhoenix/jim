# F05 — UI: Suggested-transfers panel

## Layout

Subsection lives inside the existing Transfers section, above the paired/orphan tables. ASCII matches SRS §9 mock.

```
┌─ Transfers ─────────────────────────────────────────────────────────────────┐
│                                                                             │
│  ▼ Suggested transfers (3)                                          [⌃]     │  ← header + chevron toggles collapse
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │ [HIGH]  Δ 0 days                                                    │    │
│  │   2026-05-08 · Chase Checking · "Sending money to ***1111"          │    │
│  │   −500.00 USD  (−500.00 USD in main)                                │    │
│  │   2026-05-08 · Chase Visa 1111 · "Thank you payment"                │    │
│  │   +500.00 USD  (+500.00 USD in main)                                │    │
│  │                                            [Link] [Skip] [Pick other]│   │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │ [MED]   Δ 1 day                                                     │    │
│  │   ...                                                               │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  ▶ Paired transfers (42)                                                    │
│  ▶ Orphan transfers (1)                                                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

Collapsed state:

```
│  ▶ Suggested transfers (3)                                                  │
```

Empty state with `D > 0`:

```
│  ▼ Suggested transfers (0)                                                  │
│      No transfer suggestions. Increase the suggestion window in settings    │
│      if you expect more.                                                    │
```

`D = 0` state: subsection not rendered at all.

## State machine

```
stateDiagram-v2
    [*] --> Hidden : D == 0
    [*] --> Collapsed : uiPrefs.transferSuggestionsCollapsed == true
    [*] --> Expanded : default
    Expanded --> Empty : candidates.length == 0 (and D > 0)
    Expanded --> Populated : candidates.length > 0
    Populated --> Linking : user clicks [Link]
    Linking --> Populated : F04 commits, store recomputes, row removed
    Populated --> Skipping : user clicks [Skip]
    Skipping --> Populated : F03 addSkip, row filtered out
    Populated --> PickingOther : user clicks [Pick other]   %% delegates to F06
    PickingOther --> Populated : alternates collapsed / link committed
    Expanded --> Collapsed : user clicks chevron, uiPrefs persisted
    Collapsed --> Expanded : user clicks chevron, uiPrefs persisted
    Hidden --> [*]
```

## Event flow

1. FinanceView mounts → Transfers section renders → `SuggestedTransfersPanel` reads `D` (F02 selector) and `candidates` (F03 selector).
2. If `D == 0` → return `null`.
3. Otherwise read `uiPrefs.transferSuggestionsCollapsed` → render header; if collapsed, stop here.
4. If expanded and `candidates.length == 0` → render muted hint.
5. If expanded and `candidates.length > 0` → render sorted rows; each row binds three click handlers:
   - `[Link]` → `linkTransferPair(a, b)` (F04) → F04 fires `Notice` + recompute → row drops on next render.
   - `[Skip]` → `addSkip(pairKey(a, b))` (F03) → selector filters row out → row drops on next render.
   - `[Pick other]` → expand handler from F06 → alternates panel opens for that row.
6. Chevron click → toggle `uiPrefs.transferSuggestionsCollapsed`.

## Component mapping

- `SuggestedTransfersPanel.tsx` — top-level subsection, owns header, chevron, body switch (collapsed / empty / populated). Lives under `src/ui/widgets/` per [project-structure.md › src/ui](../../../../standards/project-structure.md).
- `SuggestedTransferRow.tsx` — single candidate row; pure prop-driven, memoised. Lives beside the panel.
- `ConfidenceBadge.tsx` — small inline badge component reading colour tokens from CSS vars (per [code-style.md › Styling](../../../../standards/code-style.md)).
- Host mount-point edit: [src/ui/widgets/TransfersSection.tsx](../../../../../src/ui/widgets/TransfersSection.tsx) renders the new panel above its existing children.
- Tech stack reference: [tech-stack.md › UI Layer](../../../../standards/tech-stack.md).

## Storybook

| component | story file | variants | mocks |
|-----------|-----------|----------|-------|
| `src/ui/widgets/SuggestedTransfersPanel.tsx` | `src/ui/widgets/SuggestedTransfersPanel.stories.tsx` | `hidden-D0`, `expanded-empty-D5`, `expanded-populated-3-mixed-confidence`, `expanded-populated-200-perf`, `collapsed-with-count-badge`, `populated-cross-currency`, `populated-after-skip`, `populated-after-link-removed`, `populated-with-pick-other-stub` | Inline fake `useTransferSuggestionsStore` (from `src/testing/` factories), fake `linkTransferPair` (spy), fake `Notice` (reuse mock from `ImportWorkflow.stories.tsx`), fake `uiPrefsStore`. |
| `src/ui/widgets/SuggestedTransferRow.tsx` | `src/ui/widgets/SuggestedTransferRow.stories.tsx` | `high-same-currency`, `medium-with-hint`, `low-no-hint`, `cross-currency-row`, `long-description-truncation`, `link-disabled-while-pending` | Inline fixtures only — no store coupling. |
| `src/ui/widgets/ConfidenceBadge.tsx` | `src/ui/widgets/ConfidenceBadge.stories.tsx` | `high`, `medium`, `low` | None. |

State coverage:
- `Hidden` → `hidden-D0`.
- `Collapsed` → `collapsed-with-count-badge`.
- `Expanded` → all `expanded-*` variants.
- `Empty` → `expanded-empty-D5`.
- `Populated` → `expanded-populated-3-mixed-confidence`, `expanded-populated-200-perf`, `populated-cross-currency`.
- `Linking` → `populated-after-link-removed` (post-link state with mocked recompute).
- `Skipping` → `populated-after-skip`.
- `PickingOther` → `populated-with-pick-other-stub`.

No new global decorators; reuse existing `.jim-root` decorator from `.storybook/preview.tsx`.

## Back-link

[feature.md](./feature.md)
