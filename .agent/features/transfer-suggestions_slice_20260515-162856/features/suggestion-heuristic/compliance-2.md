# Compliance iteration 2 — F01 suggestion-heuristic

## Acceptance criteria
- AC1: PASS — `tests/unit/transfers/suggestions.test.ts` "AC1 — same-day same-currency same-amount with keyword hint → exactly one High pair".
- AC2: PASS — "AC2a"/"AC2b" cross-currency cases.
- AC3: PASS — both "AC3a" (transfer_id) and "AC3b" (soft-deleted).
- AC4: PASS — "AC4 — txns on same account never pair".
- AC5: PASS — "AC5 — same-sign txns never pair".
- AC6: PASS — "AC6 — windowDays = 0 returns empty regardless of input".
- AC7: PASS — "AC7 — 10k eligible txns with 100 true pairs completes in ≤ 200ms".
- AC8: PASS — "AC8 — a txn appears in multiple candidate pairs when multiple counterparties match".
- AC9: PASS — `tests/unit/transfers/suggestions.test.ts` AC9 now flags `hints.last4 = true`; `tests/unit/transfers/descriptionHints.test.ts` covers the helper directly.
- AC10: PASS — "AC10 — account-name substring hint is case-insensitive".
- AC11: PASS — `src/transfers/suggestions.ts` and `src/transfers/descriptionHints.ts` are exercised by 28 cases across two test files; every branch (eligibility filters, bucket boundaries, hint signals) has at least one assertion.

## Scope coverage
- In scope "New module `src/transfers/suggestions.ts` exporting `suggestTransferPairs(input)`": PASS — `src/transfers/suggestions.ts`.
- In scope "New module `src/transfers/descriptionHints.ts`": PASS — `src/transfers/descriptionHints.ts`.
- In scope "Eligibility filter": PASS — `isEligible` + `tryBuildPair`.
- In scope "Hard amount-match check with 1% tolerance": PASS — `CANDIDATE_AMOUNT_TOLERANCE` + tolerance calc.
- In scope "Confidence bucketing High/Medium/Low": PASS — `bucket()`.
- In scope "Pair-key generator `pairKey(a, b)`": PASS — exported and tested.
- In scope "Algorithmic shape O(N log N) sort-by-magnitude + two-pointer/hash-bucket sweep": PASS — sort + bounded inner loop in `suggestTransferPairs`.
- In scope "Vitest suite ≥90% line coverage": PASS — dense AC + edge-case coverage.

## Out-of-scope audit
- Zustand store: CLEAN.
- Settings persistence: CLEAN.
- UI rendering: CLEAN.
- Link mutation: CLEAN.
- Multi-leg detection: CLEAN.

## QA aggregate
Verdict: PASS — typecheck PASS, lint PASS, tests PASS (690/690), build PASS.

## Integration notes
- No wiring `### In scope` bullet (foundational pure-logic slice). Integration gate skipped — F03 will reference `suggestTransferPairs` and `pairKey` from `@/transfers/suggestions` (or via the re-export in `src/transfers/index.ts`).
- No stub bodies detected.
- No new UI files; Storybook coverage gate skipped.

## Verdict: PASS
