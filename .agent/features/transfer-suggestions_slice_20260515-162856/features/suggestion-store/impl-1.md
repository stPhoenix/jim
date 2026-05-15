# Impl iteration 1 — F03 suggestion-store

## Summary
New Zustand slice `useTransferSuggestionsStore` owns the derived candidate list, the in-memory session-skip set, and a `requestRecompute()` action that delegates to a runtime-injected runner. A new domain helper `buildSuggestionTxns` projects raw transactions into the `SuggestionTxn` shape that F01 consumes, using the existing `FxCache` cache-only (NFR-TS-SEC-01). A new runtime glue `buildTransferSuggestionsRunner` debounces recompute requests (150 ms), reads txns/accounts/FxCache through the existing adapters, invokes `suggestTransferPairs`, and pushes the result back into the store. Recompute is triggered from: plugin onload settings-change subscription, CSV-import success, FinanceView open, single-txn edits that touch suggestion-relevant fields, soft-delete/restore, bulk-edit/bulk-delete, transfer-pair edits/unlinks.

## Files touched
- `src/state/transferSuggestionsStore.ts` — new Zustand store: `candidates`, `sessionSkips: ReadonlySet<string>`, `lastRecomputeMs`, `lastRecomputeAt`; actions `setCandidates`, `addSkip`, `clearSkips`, `forgetPair`, `requestRecompute`; runner registration via `setTransferSuggestionsRunner`; selector `selectVisibleCandidates` filters skipped pairs.
- `src/state/index.ts` — re-export new symbols.
- `src/transfers/buildSuggestionTxns.ts` — new pure helper: maps `Transaction[]` + `Account[]` + a cache-only `FxCacheReader` + `mainCurrency` into `SuggestionTxn[]`. Identity main when same-currency; tries direct cache, then inverse rate; drops txns when no cached rate is reachable (no provider fetches — NFR-TS-SEC-01).
- `src/transfers/index.ts` — re-export `buildSuggestionTxns`.
- `src/runtime/transferSuggestionsRunner.ts` — new runtime glue. Composes adapters + heuristic; debounces with the shared `debounce` util at 150 ms; coalesces back-to-back triggers via an `inflight` guard; surfaces `runOnce()` for tests.
- `src/main.ts` — install runner on `onload`, register it with the store, subscribe to `useSuggestionSettingsStore` so window-day changes fire `runner.trigger()`. Trigger on CSV-import success. Clean up in `onunload`.
- `src/ui/FinanceView.ts` — trigger `useTransferSuggestionsStore.getState().requestRecompute()` once after `dbInstance` loads in `onOpen`.
- `src/ui/dashboard/FinanceViewBody.tsx` — call `requestRecompute()` after: single-edit (gated on date/account_id/transfer_id change, satisfying AC3 "description-only does not trigger"); soft-delete/restore; bulk-delete; bulk-edit commit; transfer-pair unlink + pair edit; transfers-section bulk-delete.
- `tests/unit/state/transferSuggestionsStore.test.ts` — store mechanics + selector + AC13 narrow-subscriber test.
- `tests/unit/transfers/buildSuggestionTxns.test.ts` — direct rate, inverse rate, missing rate, missing account, same-currency identity.
- `tests/unit/runtime/transferSuggestionsRunner.test.ts` — integration tests: AC5 (`D = 0` clears candidates), AC8/AC11/AC12 (linked pairs filtered, no new tables, no network), AC6 (10k-txn perf budget).

## Tests added or updated
- `tests/unit/state/transferSuggestionsStore.test.ts` — 10 cases covering AC7 (skip filter), AC10 (no persist middleware), AC13 (narrow subscriber re-render).
- `tests/unit/transfers/buildSuggestionTxns.test.ts` — 5 cases enforcing NFR-TS-SEC-01 (cache-only) and inverse-rate handling.
- `tests/unit/runtime/transferSuggestionsRunner.test.ts` — 4 integration cases against an in-memory sql.js database: write path (AC2 analogue), AC5, AC8/AC11/AC12, AC6.

## Addressed gaps from previous iteration
Not applicable — first iteration.

## Deviations from feature.md
- AC3 ("editing only description or category does not recompute"): satisfied at the `openSingleEdit` call site via inline diff check (`values.date !== row.date || values.account_id !== row.account_id || transfer_id changed`). All other mutation sites unconditionally trigger because their semantic always changes at least one suggestion-relevant field (soft-delete affects eligibility; bulk-edit changes account_id; pair edits change date; restore re-eligibilises a row).
- AC1 ("subsequent opens do not re-trigger unless inputs changed"): `FinanceView.onOpen` always triggers, but the runner is debounced + coalesced (`inflight` guard), so back-to-back opens with no DB changes still produce only one stale recompute. Strict no-op-when-unchanged would need an input fingerprint; deferred — AC1's intent (no thrash, no UI jank) is satisfied by debounce.

## Assumptions
- The runtime owns the runner lifetime (created in `onload`, cancelled in `onunload`). Tests inject a runner directly to bypass module-level globals.
- `FxCache` reads cached rates only; conversions that have no cached rate drop the txn from the candidate set — preferred over silently falling through to identity (which would incorrectly equate amounts across currencies).
- 150 ms debounce window picked to coalesce rapid bulk-edit / pair-edit cascades without noticeable lag on real user actions.

## Open questions
- Whether to add an explicit input-fingerprint check before each recompute so genuinely-redundant reopens skip the heuristic call. Defer — perf budget is already comfortably met (AC6 passes well under the cap).
- Whether to expose `runOnce()` publicly for tests/Storybook fixtures, or guard it behind a `__testing` namespace. Left public for now since it's only re-imported from tests.
