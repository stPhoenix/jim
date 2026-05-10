# QA iteration 1 — F05 sample-csv-download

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
Verdict: PASS (14 files, 58 tests)

## Build

Command: `pnpm build`
Exit: 0
Verdict: PASS — `main.js = 252.4 KB` (Zod + CSV module now reachable from main; +65 KB over F04 baseline). Within 1024 KB budget.

## Verdict: PASS
