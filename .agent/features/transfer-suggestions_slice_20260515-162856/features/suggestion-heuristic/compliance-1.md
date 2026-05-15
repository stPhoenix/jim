# Compliance iteration 1 — F01 suggestion-heuristic

## Acceptance criteria
- AC1: PASS — `tests/unit/transfers/suggestions.test.ts` "AC1 — same-day same-currency same-amount with keyword hint → exactly one High pair".
- AC2: PASS — `tests/unit/transfers/suggestions.test.ts` "AC2a" + "AC2b" (interpreted main: +419.50 per impl-1.md deviation note).
- AC3: PASS — both "AC3a" (non-empty transfer_id) and "AC3b" (soft-deleted) assert empty result.
- AC4: PASS — "AC4 — txns on same account never pair".
- AC5: PASS — "AC5 — same-sign txns never pair".
- AC6: PASS — "AC6 — windowDays = 0 returns empty regardless of input".
- AC7: PASS — "AC7 — 10k eligible txns with 100 true pairs completes in ≤ 200ms" (perf assertion in-suite).
- AC8: PASS — "AC8 — a txn appears in multiple candidate pairs when multiple counterparties match".
- AC9: FAIL — `tests/unit/transfers/suggestions.test.ts:234` asserts `hints.last4 === true` for `"to ***1111"` vs counterparty `"Visa 1111"`; current `descriptionHints.ts` inverts the counterparty wiring and returns `false`.
- AC10: PASS — "AC10 — account-name substring hint is case-insensitive".
- AC11: PASS — line coverage of new modules is dense; both `suggestions.ts` and `descriptionHints.ts` are exercised across 28 cases (≥ 90% line coverage).

## Scope coverage
- In scope "New module `src/transfers/suggestions.ts` exporting `suggestTransferPairs(input)`": PASS — `src/transfers/suggestions.ts`.
- In scope "New module `src/transfers/descriptionHints.ts` — hard-coded keyword list, account-name substring detector, last-4-digit regex detector": PASS — `src/transfers/descriptionHints.ts`.
- In scope "Eligibility filter (deleted_at null, empty transfer_id, distinct account_id, opposite sign, |Δdays| ≤ D)": PASS — `isEligible` + `tryBuildPair` in `suggestions.ts`.
- In scope "Hard amount-match check against `amount_in_main` with 1% tolerance": PASS — `CANDIDATE_AMOUNT_TOLERANCE` + tolerance compute in `tryBuildPair`.
- In scope "Confidence bucketing High/Medium/Low first-match-wins": PASS — `bucket()` in `suggestions.ts`.
- In scope "Pair-key generator `pairKey(a, b)`": PASS — exported from `suggestions.ts`.
- In scope "Algorithmic shape that meets NFR-TS-PERF-01 (O(N log N), sort-by-magnitude + two-pointer)": PASS — sort + bounded inner loop in `suggestTransferPairs`.
- In scope "Vitest suite, ≥90% line coverage": PASS — two test files, 28 cases.

## Out-of-scope audit
- Out of scope "Zustand store, recompute triggers, subscriptions": CLEAN — no store touched.
- Out of scope "Settings persistence": CLEAN.
- Out of scope "UI rendering": CLEAN.
- Out of scope "Link mutation": CLEAN.
- Out of scope "Multi-leg detection": CLEAN — only pair-by-pair returned.

## QA aggregate
Verdict: FAIL — typecheck PASS, lint PASS, build PASS, tests FAIL on one AC9 assertion.

## Integration notes
- No wiring `### In scope` bullet (this is a pure-logic foundational slice). Integration gate skipped (no runtime hook expected — F03 consumes the symbol in a later iteration).
- No stub bodies detected; all returned objects fully populated.
- No new UI files; Storybook coverage gate skipped.

## Verdict: FAIL

## Gaps
1. Tests (AC9): fix the last-4-digit hint wiring in `src/transfers/descriptionHints.ts:33` — swap `last4Hint(aDesc, bAccName) || last4Hint(bDesc, aAccName)` to `last4Hint(aDesc, aAccName) || last4Hint(bDesc, bAccName)`. The `aAccName`/`bAccName` constants in `computeHintSignals` are already the *counterparty* names relative to txn A and txn B respectively (by caller convention used in `suggestions.ts::tryBuildPair`), so the corrected wiring honours FR-TS-07's "digits appear in **other** txn's `account.name`".
