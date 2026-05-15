# F03 — Suggestion store & recompute orchestration

## Purpose

Single Zustand slice that owns the derived candidate list, the session-only skip set, and the orchestration logic that re-invokes the heuristic from F01 whenever the inputs change. Provides a narrow selector surface for the panel UI (F05/F06) and the link action (F04) so unrelated widgets do not re-render on suggestion-list churn. Backs [FR-TS-01](../../context.md#candidate-detection), [FR-TS-04](../../context.md#candidate-detection), [FR-TS-05](../../context.md#candidate-detection), [FR-TS-11](../../context.md#linking), [FR-TS-18](../../context.md#ui), [FR-TS-20](../../context.md#settings), [FR-TS-21](../../context.md#persistence--state), [FR-TS-23](../../context.md#persistence--state), and [NFR-TS-SEC-01](../../context.md#non-functional-requirements).

## Scope

In scope:

- New Zustand slice `src/state/transferSuggestionsStore.ts` holding:
  - `candidates: CandidatePair[]` — derived, recomputed on demand.
  - `sessionSkips: Set<string>` — keys = `pairKey(a, b)` (from F01). In memory only.
  - `lastRecomputeMs: number` — for observability.
  - Actions: `recompute()`, `addSkip(pairKey)`, `clearSkips()` (for test only), `forgetPair(pairKey)` (called by F04 after link).
- Subscriptions / triggers wired in the plugin runtime so `recompute()` fires on:
  - successful CSV import (after import pipeline commits);
  - any txn edit touching `date`, `original_amount`, `original_currency`, `account_id`, or `transfer_id` (incl. bulk-edit commit and unlink);
  - soft-delete / restore;
  - suggestion-window setting change (subscribes to F02's selector);
  - first FinanceView open when txns exist and `D > 0`.
- Apply session-skip filter inside the selector that the UI consumes — skipped pairs are present in `candidates` but excluded from the rendered list (keeps invariants simple if a skipped pair becomes invalid later).
- Perf budget: each `recompute()` call must respect [NFR-TS-PERF-01](../../context.md#non-functional-requirements) (≤ 200 ms for 10,000 eligible txns) — measured via a dev-mode timing log.
- No persistence of `sessionSkips` to sqlite, no mirroring to `loadData`/`saveData`.

Out of scope:

- The heuristic itself (F01).
- The settings field (F02).
- The DB write to set `transfer_id` (F04).
- Rendering, badges, action buttons, collapse persistence (F05).
- Alternates panel (F06).

## Acceptance criteria

1. After plugin boot with `D > 0` and a non-empty `transactions` table, opening FinanceView triggers exactly one `recompute()`; subsequent opens do not re-trigger unless inputs changed. Traces to [FR-TS-04](../../context.md#candidate-detection).
2. Committing a CSV import fires `recompute()` exactly once after the final txn write. Traces to [FR-TS-04](../../context.md#candidate-detection).
3. Editing a txn's `date`, `original_amount`, `original_currency`, `account_id`, or `transfer_id` fires `recompute()`; editing only `description` or `category` does not. Traces to [FR-TS-04](../../context.md#candidate-detection).
4. Soft-deleting or restoring a txn fires `recompute()`. Traces to [FR-TS-04](../../context.md#candidate-detection).
5. Persisting a new value via F02's setting fires `recompute()`; setting `D = 0` results in `candidates = []`. Traces to [FR-TS-20](../../context.md#settings), [FR-TS-02](../../context.md#candidate-detection) (via F01).
6. With 10,000 eligible txns, `recompute()` returns in ≤ 200 ms (asserted by perf-bound integration test). Traces to [NFR-TS-PERF-01](../../context.md#non-functional-requirements), [FR-TS-05](../../context.md#candidate-detection).
7. `addSkip(pairKey)` removes that pair from the selector output for the rest of the session; reloading the plugin (or closing+reopening FinanceView) results in the pair re-appearing in the selector output if still a candidate. Traces to [FR-TS-23](../../context.md#persistence--state), [FR-TS-15](../../context.md#ui) (UI integration in F05).
8. After F04 links a pair, the store's selector no longer surfaces that pair (because both txns now have `transfer_id` set and the next `recompute()` filters them out). Traces to [FR-TS-09](../../context.md#linking) and [FR-TS-11](../../context.md#linking).
9. After the user unlinks a paired transfer via the existing FR-TRANSFER-09 flow, the next `recompute()` re-surfaces the pair if heuristic still matches. Traces to [FR-TS-11](../../context.md#linking).
10. The store has no `persist` middleware and `loadData`/`saveData` does not touch `sessionSkips`. Traces to [FR-TS-23](../../context.md#persistence--state).
11. No new sqlite tables, columns, or indexes introduced. Traces to [FR-TS-21](../../context.md#persistence--state).
12. No new outbound network calls. The store does not import `fetch`, MSW, or any FX provider directly — FX lookups stay in the existing cache, accessed via the FX converter handed to F01. Traces to [NFR-TS-SEC-01](../../context.md#non-functional-requirements).
13. A consumer subscribing with `useTransferSuggestionsStore(s => s.candidates)` re-renders on candidate changes but a consumer subscribing with `useTransferSuggestionsStore(s => s.lastRecomputeMs)` does not re-render on skip-set mutation. Traces to [FR-TS-18](../../context.md#ui).

## Dependencies

- Depends on:
  - [F01 suggestion-heuristic](../suggestion-heuristic/feature.md) — invokes `suggestTransferPairs` and reuses `pairKey`.
  - [F02 suggestion-window-setting](../suggestion-window-setting/feature.md) — reads window value, subscribes to changes.
- Consumed by [F04 link-transfer-pair](../link-transfer-pair/feature.md), [F05 suggested-transfers-panel](../suggested-transfers-panel/feature.md), [F06 pick-other-alternates](../pick-other-alternates/feature.md).
- Context anchors:
  - [Candidate detection](../../context.md#candidate-detection) — FR-TS-01, FR-TS-04, FR-TS-05.
  - [Linking](../../context.md#linking) — FR-TS-11.
  - [UI](../../context.md#ui) — FR-TS-18.
  - [Settings](../../context.md#settings) — FR-TS-20.
  - [Persistence & state](../../context.md#persistence--state) — FR-TS-21, FR-TS-23.

## Implementation notes

- Store placement and naming follow [project-structure.md › src/state](../../../../standards/project-structure.md). Existing stores: `financeFilterStore.ts`, `notificationsStore.ts`, `uiPrefsStore.ts` — add the new slice as a peer.
- Zustand patterns (one store per bounded concern, narrow selectors, actions colocated, no broad `useStore()`): [code-style.md › Zustand](../../../../standards/code-style.md).
- Subscription wiring lives in the plugin runtime glue: [project-structure.md › src/runtime](../../../../standards/project-structure.md).
- Debounce hot recomputes (rapid txn edits, bulk-edit commit) with the shared util per [code-style.md › Async & Concurrency](../../../../standards/code-style.md). Existing util at [src/util/debounce.ts](../../../../../src/util/debounce.ts).
- Transactions adapter as the txn source: [src/transactions/transactionsAdapter.ts](../../../../../src/transactions/transactionsAdapter.ts); follow the layering rule UI → State → Domain → Adapter → Platform per [code-style.md › Imports & Module Boundaries](../../../../standards/code-style.md).
- FX converter and `amount_in_main` resolution come from the existing FX module per [tech-stack.md › Data Layer](../../../../standards/tech-stack.md) and the no-new-network rule [NFR-TS-SEC-01](../../context.md#non-functional-requirements).
- Recompute logging: structured key/value, debug-level only — no PII per [code-style.md › Logging](../../../../standards/code-style.md).
- Tests: in-memory `Database` + adapter fakes per [code-style.md › Testing](../../../../standards/code-style.md).

## Open questions

- Should `recompute()` be a coalescing async function (`AbortController`-aware) to handle back-to-back triggers, or a synchronous compute on the main thread? Recommend coalescing via the shared debounce util + a `dirty` flag, keep compute itself synchronous. Confirm with implementer.
- Where does the perf-bound test live — under `tests/unit/state/` or `tests/integration/`? Recommend integration since it exercises adapter + heuristic together; defer per [SRS implementation notes](../../context.md#scope).
