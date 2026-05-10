# F29 — FX rate inspector — UI

## Layout

```
┌──────────────────── FX rate inspector ────────────────────────┐
│ Filters                                                        │
│   Base [ USD ▾ ]  Quote [ Any ▾ ]  Date [ 2026-01-01 .. now ]  │
│                                                                │
│ Cached rates                                                   │
│ ┌──────────┬──────┬───────┬────────┬────────────┬─────┐        │
│ │ Date ▼   │ Base │ Quote │ Rate   │ Fetched    │     │        │
│ ├──────────┼──────┼───────┼────────┼────────────┼─────┤        │
│ │ 2026-05-09│ USD  │ EUR   │ 0.9210 │ 2026-05-09 │ Copy│        │
│ │ 2026-05-08│ USD  │ EUR   │ 0.9233 │ 2026-05-08 │ Copy│        │
│ └──────────┴──────┴───────┴────────┴────────────┴─────┘        │
│                                                                │
│ Manual lookup                                                  │
│   Amount [ 100.00 ]   From [ USD ▾ ]  To [ EUR ▾ ]             │
│   Date   [ 2026-05-08 ]              [ Look up ]               │
│                                                                │
│ Result                                                         │
│   100 USD = 92.33 EUR  (source: cache-hit)                     │
└────────────────────────────────────────────────────────────────┘

Pending result
┌─────────────────────────────────────────┐
│ 100 USD ≈ ? EUR  (source: pending)      │
│ Provider unreachable. Try again later.  │
└─────────────────────────────────────────┘
```

## State machine

```
[open:browsing] --filter change--> [open:browsing:querying]
[open:browsing:querying] --rows ready--> [open:browsing]
[open:browsing] --submit lookup--> [open:lookup-pending]
[open:lookup-pending] --convert ok cache-hit--> [open:lookup-result-cache]
[open:lookup-pending] --convert ok fetched--> [open:lookup-result-fetched]
[open:lookup-pending] --convert pending--> [open:lookup-result-pending]
```

## Event flow

1. User clicks "Open FX rate inspector" in settings.
2. Modal mounts; cached rates queried via `FinanceDb` filtered by current filter inputs.
3. User edits filter → query re-runs with debounce 200 ms.
4. User submits manual lookup → `convert(...)` returns; UI renders result + source badge.
5. Close → React root unmounts.

## Component mapping

| Block              | Implementation                        | Source                                                                             |
| ------------------ | ------------------------------------- | ---------------------------------------------------------------------------------- |
| Modal host         | Obsidian `Modal` subclass             | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Cached rates table | Custom React table over windowed list | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| Lookup form        | React + Zod resolver                  | [code-style.md — Zod](../../../../standards/code-style.md#zod)                     |
| Source badge       | React span + Lucide icon              | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |

## Storybook

| component                                 | story file                         | variants                                                                                                                                                 | mocks                                                                      |
| ----------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/ui/finance/FxRateInspectorModal.tsx` | `FxRateInspectorModal.stories.tsx` | `open:browsing`, `open:browsing:querying`, `open:lookup-pending`, `open:lookup-result-cache`, `open:lookup-result-fetched`, `open:lookup-result-pending` | injected `FinanceDb` query result + injected `convert` returning each kind |
| `src/ui/finance/CachedRatesTable.tsx`     | `CachedRatesTable.stories.tsx`     | `populated`, `empty`, `loading`                                                                                                                          | static fixtures in `__stories__/mocks/fx/`                                 |
| `src/ui/finance/FxLookupForm.tsx`         | `FxLookupForm.stories.tsx`         | `idle`, `validation-error`, `submitting`                                                                                                                 | none                                                                       |
| `src/ui/finance/FxSourceBadge.tsx`        | `FxSourceBadge.stories.tsx`        | `cache-hit`, `fetched`, `pending`                                                                                                                        | none                                                                       |

Stories use the Obsidian theme decorator and the `modal-host` decorator from [F24](../txn-edit-modal/ui.md). Reuse the `fx-mock` decorator from [F14](../fx-backfill/ui.md) for the lookup form.

## Back-link

[← feature.md](./feature.md)
