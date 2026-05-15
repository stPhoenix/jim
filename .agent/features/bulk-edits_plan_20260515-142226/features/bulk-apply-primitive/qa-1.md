# QA iteration 1 — F01 bulk-apply-primitive

## Typecheck
Command: `pnpm run typecheck` (`tsc --noEmit`)
Exit: 0
Verdict: PASS

## Lint
Command: `pnpm run lint` (`eslint .`)
Exit: 0
Verdict: PASS

## Tests
Command: `pnpm run test` (`vitest run`)
Exit: 0
Verdict: PASS (78 files, 644 tests passed)

## Build
Command: `pnpm run build`
Exit: 0
Verdict: PASS (bundle 1307.1 KB; budget 1280 KB; pre-existing -27.1 KB headroom warning unrelated to this feature)

## Verdict: PASS
