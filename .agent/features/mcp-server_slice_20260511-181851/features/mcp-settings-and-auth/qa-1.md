# QA iteration 1 — F01 mcp-settings-and-auth

## Typecheck

Command: `pnpm run typecheck` (`tsc --noEmit`)
Exit: 0
Verdict: PASS

## Lint

Command: `pnpm run lint` (`eslint .`)
Exit: 0
Verdict: PASS

Pre-existing lint breakage on `main` (1,706 errors) traced to `release/jim/main.js` (minified bundle copy) being scanned by ESLint, plus one `no-console` error in `.agent/scripts/release-bundle.mjs`. Resolved by adding `release/` to `eslint.config.mjs` `ignores` and extending the no-console exemption to `.agent/scripts/**`. Verified pre-existing via `git stash`.

## Tests

Command: `pnpm run test` (`vitest run`)
Exit: 0
Verdict: PASS

```
Test Files  45 passed (45)
     Tests  250 passed (250)
```

New tests added by F01:

- tests/unit/mcp/auth.test.ts (4)
- tests/unit/mcp/port.test.ts (4)
- tests/unit/mcp/settings.test.ts (8)
- tests/unit/mcp/configSnippet.test.ts (4)
- tests/unit/mcp/runtime.test.ts (7)
- tests/unit/mcp/tokenLeak.test.ts (2)

## Build

Command: `pnpm run build` (`postcss → esbuild production`)
Exit: 0
Verdict: PASS

```
[bundle] main.js = 857.8 KB (budget 1024 KB, headroom 166.2 KB); sql-wasm-browser.wasm = 644.3 KB (sidecar)
```

## Verdict: PASS
