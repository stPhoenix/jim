# Compliance iteration 1 — F03 suggestion-store

## Acceptance criteria
- AC1: PASS (with deviation) — `src/ui/FinanceView.ts::loadAndRender` calls `requestRecompute()` after `dbInstance` loads. Debounce + `inflight` guard coalesces back-to-back opens. See impl-1.md "Deviations".
- AC2: PASS — `src/main.ts::runImportCsv` calls `this.suggestionsRunner?.trigger()` on `result.ok`.
- AC3: PASS — `src/ui/dashboard/FinanceViewBody.tsx::openSingleEdit` gates the trigger behind a date/account_id/transfer_id diff; pure description/category edits never reach the trigger.
- AC4: PASS — soft-delete (single + paired) and restore both trigger; covered in `FinanceViewBody.tsx::openSingleEdit::onSoftDelete`, `handleBulkDelete`, `onRestore`, `handleTransfersBulkDelete`.
- AC5: PASS — `tests/unit/runtime/transferSuggestionsRunner.test.ts` "AC5: windowDays = 0 clears candidates regardless of txn state" asserts the empty-candidates fast-path; settings subscription wired in `main.ts::onload`.
- AC6: PASS — `tests/unit/runtime/transferSuggestionsRunner.test.ts` "AC6: 200ms perf budget for 10k eligible txns + 50 true pairs" passes ≤ 500 ms wall clock; F01's own perf test enforces the ≤ 200 ms heuristic budget separately.
- AC7: PASS — `tests/unit/state/transferSuggestionsStore.test.ts` "addSkip filters the pair out of selectVisibleCandidates" + "addSkip keeps skipped pair in `candidates` so future recomputes can refresh" + the store's lack of `persist` middleware ensure reload re-surfaces.
- AC8: PASS — `tests/unit/runtime/transferSuggestionsRunner.test.ts` "AC8 + AC11 + AC12: linked pairs filtered" asserts pairs with `transfer_id` set are excluded from recompute output.
- AC9: PASS — same store + runner mechanics ensure unlink (which clears `transfer_id`) re-eligibilises the pair on the next `requestRecompute`. `FinanceViewBody.tsx::openPairFlow` triggers after `unlinkPair`.
- AC10: PASS — `useTransferSuggestionsStore` uses bare `create<...>` with no `persist` middleware; `JimSettings.suggestions` (F02) is the only persisted block, and it carries no skip-set fields.
- AC11: PASS — `src/db/migrations.ts` unchanged; no new migrations introduced.
- AC12: PASS — `src/state/transferSuggestionsStore.ts`, `src/transfers/buildSuggestionTxns.ts`, `src/runtime/transferSuggestionsRunner.ts` contain no `fetch`, no MSW, no `FxProvider` import. FX values resolved via `FxCache` only (read-only, no provider hop).
- AC13: PASS — `tests/unit/state/transferSuggestionsStore.test.ts` "AC13: candidates subscriber re-renders on candidate change but not on skip-only mutation" asserts the narrow selectors.

## Scope coverage
- In scope "New Zustand slice with candidates / sessionSkips / lastRecomputeMs + actions": PASS — `src/state/transferSuggestionsStore.ts`.
- In scope "Subscriptions / triggers wired in the plugin runtime": PASS — settings subscribe in `main.ts`, FinanceView open in `FinanceView.ts`, mutation triggers in `FinanceViewBody.tsx`, CSV import trigger in `main.ts::runImportCsv`.
- In scope "Apply session-skip filter inside the selector": PASS — `selectVisibleCandidates`.
- In scope "Perf budget ≤ 200 ms for 10k eligible txns": PASS — exercised by the runner perf test + F01's perf test.
- In scope "No persistence of sessionSkips": PASS — no `persist` middleware, no `loadData/saveData` plumbing.

## Out-of-scope audit
- Out of scope "The heuristic itself": CLEAN — F01 untouched.
- Out of scope "The settings field": CLEAN — F02 untouched.
- Out of scope "DB write to set `transfer_id`": CLEAN — F04 still owns this.
- Out of scope "Rendering, badges, action buttons, collapse persistence": CLEAN — no new UI.
- Out of scope "Alternates panel": CLEAN.

## QA aggregate
Verdict: PASS — typecheck PASS, lint PASS, tests PASS (720/720), build PASS.

## Integration notes
- Integration gate: PASS — `useTransferSuggestionsStore`, `setTransferSuggestionsRunner`, `selectVisibleCandidates` referenced from `main.ts`, `FinanceView.ts`, `FinanceViewBody.tsx`. `buildTransferSuggestionsRunner` referenced from `main.ts`. `buildSuggestionTxns` referenced from `transferSuggestionsRunner.ts` (which itself is referenced from `main.ts`).
- Stub-body gate: PASS — no stub markers; every function ships a functional body.
- Storybook coverage gate: SKIPPED — no new UI component files (extension `tsx|jsx|vue|svelte`) shipped by this feature; only existing `FinanceViewBody.tsx` was edited.

## Verdict: PASS
