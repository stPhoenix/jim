# QA iteration 1 — F01 suggestion-heuristic

## Typecheck
Command: `pnpm run typecheck`
Exit: 0
Verdict: PASS

## Lint
Command: `pnpm run lint`
Exit: 0
Verdict: PASS

## Tests
Command: `pnpm run test`
Exit: 1
```
FAIL  tests/unit/transfers/suggestions.test.ts > suggestTransferPairs > AC9 — last-4-digit hint fires for "to ***1111" against account name "Visa 1111"
AssertionError: expected false to be true
- Expected
+ Received
- true
+ false
 ❯ tests/unit/transfers/suggestions.test.ts:234:35
Test Files  1 failed | 81 passed (82)
Tests       1 failed | 689 passed (690)
```
Verdict: FAIL

## Build
Command: `pnpm run build`
Exit: 0
Verdict: PASS

(Bundle size emits a pre-existing budget-headroom warning unrelated to this feature; non-blocking.)

## Verdict: FAIL

## Gaps
1. `tests/unit/transfers/suggestions.test.ts` AC9 fails — `last4` hint not flagged when description carries the digits and the *counterparty* account name contains them. Root cause in `src/transfers/descriptionHints.ts`: `last4Hint(aDesc, bAccName)` reads txn A's description against txn B's *counterparty account name* (which already maps to txn A's account), inverting the intended FR-TS-07 direction. Expected wiring: `last4Hint(aDesc, aAccName)` where `aAccName = norm(a.counterpartyAccountName)` (i.e. the *other* account's name relative to txn A).
