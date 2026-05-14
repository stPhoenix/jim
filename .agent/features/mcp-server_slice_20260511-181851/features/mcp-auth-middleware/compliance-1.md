# Compliance iteration 1 — F03 mcp-auth-middleware

## Acceptance criteria

- AC1 (missing/wrong bearer → HTTP 401 + `-32001` envelope): PASS — `src/mcp/server.ts:227` returns 401 with `JSON.stringify({ jsonrpc: '2.0', id: null, error: authRequired() })`. Tests `tests/unit/mcp/server.test.ts:215` (no header), `:247` (wrong token).
- AC2 (constant-time comparison; mismatch position independent): PASS — `src/mcp/authMiddleware.ts:14` uses `crypto.timingSafeEqual` over equal-length UTF-8 buffers. Test `tests/unit/mcp/authMiddleware.test.ts:32` ("compareTokensConstantTime cost is independent of mismatch position") asserts the elapsed-time ratio of 50 k early-mismatch vs late-mismatch comparisons is < 3.
- AC3 (auth applies to SSE handshake; curl with no header to `/mcp/sse` → 401): PASS — request listener does NOT branch on method; GET (SSE upgrade) and POST follow the same auth gate. Test `server.test.ts:236` ("rejects GET /mcp/sse without Authorization with HTTP 401"). Note: per F02 deviation, the SDK uses a single `/mcp` path for both POST and GET; the test exercises GET with `Accept: text/event-stream` against `/mcp`.
- AC4 (`mcp.auth.fail` log on every failure, carrying `remote`): PASS — `src/mcp/server.ts:222` `this.opts.logger.warn('mcp.auth.fail', { remote })`. Test `server.test.ts:268` ("emits mcp.auth.fail log on rejection").
- AC5 (error helper produces `{ code, message, data: { reason, hint?, details? } }`; named helpers for the full FR-19 set): PASS — `src/mcp/errors.ts` ships all ten helpers; `errors.test.ts:53` tabulates each helper's code + reason.
- AC6 (`Access-Control-Allow-Origin: null` on every response): PASS — `src/mcp/server.ts:216` `res.setHeader('Access-Control-Allow-Origin', 'null')` before any branching. Test `server.test.ts:281` ("sets Access-Control-Allow-Origin: null on responses").
- AC7 (no token leak in logs, including failures): PASS — `mcp.auth.fail` payload carries `remote` only; logger's always-redact list (`token`/`authorization`/`auth`) further protects against accidental future log lines. Test `server.test.ts:272` asserts `for (const line of out.sink.lines) expect(line).not.toContain(TOKEN)` after a 401 cycle.

## Scope coverage

- In scope "HTTP middleware on every incoming request (RPC + SSE)": PASS — single listener inside `bindOnce` handles both; auth gate is unconditional.
- In scope "401 + JSON-RPC `-32001` body on mismatch/missing": PASS — see AC1.
- In scope "`Access-Control-Allow-Origin: null` on every response": PASS — see AC6.
- In scope "Constant-time compare helper": PASS — `compareTokensConstantTime`.
- In scope "Shared error helpers in `src/mcp/errors.ts`": PASS — full helper set.
- In scope "Code table constants for FR-19": PASS — `MCP_ERROR_CODES`.

## Out-of-scope audit

- "Token rotation flow": CLEAN — F01/F02 own; this feature only consumes the token captured at bind.
- "Logging event taxonomy + redaction (F04)": CLEAN — emits `mcp.auth.fail` via existing logger; no schema/redaction policy authored here.
- "Tool-specific error usage": CLEAN — no tools shipped.

## Integration gate (§5.3.1)

Entry point scanned: `src/main.ts`.

Modules created: `src/mcp/errors.ts`, `src/mcp/authMiddleware.ts`.

The middleware + error helpers are wired through `src/mcp/server.ts` (`isAuthorized`, `authRequired`); `server.ts` is reached from `main.ts` via the chain established in F02 (`JimMcpServer` instantiated in `onload`). Re-exports under `@/mcp` (barrel) make the helpers reachable for F06+ tool features.

Verdict: gate PASS.

## Stub-body gate (§5.3.2)

Scanned new + edited files. No `throw new Error('not yet …')`, `Promise.reject`, `unimplemented`, `TODO`-only bodies. Auth gate is functional; error helpers return concrete objects.

Verdict: gate PASS.

## Storybook coverage gate (§5.3.3)

No new UI component files. Gate skipped (clean).

## QA aggregate

`qa-1.md` verdict: PASS — typecheck 0, lint 0, 287 tests passing (+23 new), build 1167.0 KB / 1280 KB.

## Verdict: PASS
