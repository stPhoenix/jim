# F06 — UI: Pick-other alternates panel

## Layout

Inline expansion under the focused row.

```
┌─────────────────────────────────────────────────────────────────────┐
│ [HIGH]  Δ 0 days                                                    │
│   2026-05-08 · Chase Checking · "Sending money to ***1111"          │
│   −500.00 USD  (−500.00 USD in main)                                │
│   2026-05-08 · Chase Visa 1111 · "Thank you payment"                │
│   +500.00 USD  (+500.00 USD in main)                                │
│                                            [Link] [Skip] [Pick other ▾]│
│                                                                     │
│  ╭─ Alternates for the outflow on 2026-05-08 ────────────────────╮  │
│  │ [MED]  Δ 1 day                                                │  │
│  │   ↪ 2026-05-09 · Chase Savings · "transfer in"                │  │
│  │   +500.00 USD  (+500.00 USD in main)                          │  │
│  │                                                  [Link this]  │  │
│  │ [LOW]  Δ 2 days                                               │  │
│  │   ↪ 2026-05-10 · Brokerage · "ACH credit"                     │  │
│  │   +500.00 USD  (+500.00 USD in main)                          │  │
│  │                                                  [Link this]  │  │
│  ╰───────────────────────────────────────────────────────────────╯  │
└─────────────────────────────────────────────────────────────────────┘
```

Empty state:

```
│  ╭─ Alternates for the outflow on 2026-05-08 ────────────────────╮  │
│  │ No other candidates for this transaction.                     │  │
│  ╰───────────────────────────────────────────────────────────────╯  │
```

## State machine

```
stateDiagram-v2
    [*] --> Closed
    Closed --> Open : user clicks [Pick other] on row R
    Open --> Closed : user clicks [Pick other] on row R again (toggle)
    Open --> SwitchedToOtherRow : user clicks [Pick other] on a different row R'
    SwitchedToOtherRow --> Open : alt panel rebinds to R'
    Open --> Linking : user clicks [Link this] on alternate A
    Linking --> Closed : F04 commits, F03 recompute, R and A drop from list
    Open --> AutoCollapsed : focusedPair no longer in candidates (e.g. deleted, linked elsewhere)
    AutoCollapsed --> Closed
```

## Event flow

1. User clicks `[Pick other]` on row R → handler writes `focusedPairKey = pairKey(R.a, R.b)` to F03 store.
2. `SuggestedTransfersAlternates` subscribes to `focusedPairKey` + `candidates`; computes `alternates(focusedPair, candidates)` and renders below R.
3. If alternates is empty → render muted hint.
4. User clicks `[Link this]` on alternate A → handler calls [F04 linkTransferPair(A.a, A.b)](../link-transfer-pair/feature.md). F04 commits, fires `Notice`, calls F03 `recompute()`.
5. After recompute: R and A both vanish from `candidates`; the alternates selector returns empty; store clears `focusedPairKey`.
6. User clicks `[Pick other]` on a different row R' → handler overwrites `focusedPairKey`; previous expansion unmounts, new one mounts (single panel invariant).
7. Click outside or toggle on same row → `focusedPairKey = null`, expansion unmounts.

## Component mapping

- `SuggestedTransfersAlternates.tsx` — alternates expansion; reads `focusedPairKey` + `candidates` from F03; emits `[Link this]` click → F04. Lives under `src/ui/widgets/` per [project-structure.md › src/ui](../../../../standards/project-structure.md).
- `AlternateRow.tsx` — single alternate row showing the OTHER half (not the shared txn) with badge + `[Link this]`. Pure prop-driven.
- Reuses `ConfidenceBadge.tsx` from F05.
- Hooked into F05's `SuggestedTransfersPanel.tsx` directly beneath the focused row.
- Stack reference: [tech-stack.md › UI Layer](../../../../standards/tech-stack.md).

## Storybook

| component | story file | variants | mocks |
|-----------|-----------|----------|-------|
| `src/ui/widgets/SuggestedTransfersAlternates.tsx` | `src/ui/widgets/SuggestedTransfersAlternates.stories.tsx` | `closed-default`, `open-two-alternates`, `open-mixed-confidence`, `open-empty-no-alternates`, `linking-pending`, `auto-collapsed-after-focus-removed`, `switched-to-other-row` | Inline fake F03 store with mutable `focusedPairKey` + `candidates`; spy `linkTransferPair`; fake `Notice`. |
| `src/ui/widgets/AlternateRow.tsx` | `src/ui/widgets/AlternateRow.stories.tsx` | `high`, `medium-with-hint`, `low-no-hint`, `cross-currency` | Inline fixtures only. |

State coverage:
- `Closed` → `closed-default`.
- `Open` → `open-two-alternates`, `open-mixed-confidence`.
- `SwitchedToOtherRow` → `switched-to-other-row`.
- `Linking` → `linking-pending`.
- `AutoCollapsed` → `auto-collapsed-after-focus-removed`.
- Empty-list edge: `open-empty-no-alternates`.

Reuses `.jim-root` decorator from `.storybook/preview.tsx`. No new globals.

## Back-link

[feature.md](./feature.md)
