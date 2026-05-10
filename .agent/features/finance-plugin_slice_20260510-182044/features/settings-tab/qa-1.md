# QA iteration 1 — F28 settings-tab

## Typecheck

Command: `pnpm typecheck`
Exit: 0
Verdict: PASS

## Lint

Command: `pnpm lint`
Exit: 0
Verdict: PASS

## Tests

Command: `pnpm test`
Exit: 0
Verdict: PASS (36 files, 183 tests)

## Build

Command: `pnpm build`
Exit: 0
Verdict: PASS — `main.js = 804.7 KB`. 219 KB headroom under the 1 024 KB budget.

## Verdict: PASS
