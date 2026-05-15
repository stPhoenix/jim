# QA iteration 1 — F02 suggestion-window-setting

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
FAIL  tests/unit/state/suggestionSettingsStore.test.ts > suggestionWindowSchema > rejects empty string
AssertionError: expected true to be false
- Expected
+ Received
- false
+ true
 ❯ tests/unit/state/suggestionSettingsStore.test.ts:75:58
Test Files  1 failed | 82 passed (83)
Tests       1 failed | 699 passed (700)
```
Verdict: FAIL

## Build
Skipped (test failure already fails the gate; will be re-run in iter 2).
Verdict: SKIPPED

## Verdict: FAIL

## Gaps
1. `tests/unit/state/suggestionSettingsStore.test.ts:75` — the assertion `suggestionWindowSchema.safeParse('').success === false` is incorrect: `z.coerce.number()` coerces `''` to `0` (per JavaScript `Number('')`), which passes `.int().min(0).max(30)`. This is intentional behaviour: a cleared field commits to `0` (disables suggestions, per FR-TS-19 helper text). Fix the test to assert `.success === true` and `data === 0`.
