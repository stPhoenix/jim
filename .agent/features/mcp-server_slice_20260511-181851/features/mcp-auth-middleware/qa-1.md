# QA iteration 1 — F03 mcp-auth-middleware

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
Exit: 0
Verdict: PASS

```
Test Files  49 passed (49)
     Tests  287 passed (287)
```

New cases: errors.test.ts (12) + authMiddleware.test.ts (5) + server.test.ts (+6).

## Build

Command: `pnpm run build`
Exit: 0
Verdict: PASS

```
[bundle] main.js = 1167.0 KB (budget 1280 KB, headroom 113.0 KB)
```

## Verdict: PASS
