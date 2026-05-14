# Impl iteration 1 — F03 mcp-auth-middleware

## Summary

Inserted a bearer-token gate ahead of every MCP request handled by `JimMcpServer`. New `src/mcp/authMiddleware.ts` exports `extractBearer`, `compareTokensConstantTime` (Node `crypto.timingSafeEqual` over equal-length UTF-8 buffers), and `isAuthorized`. The request listener inside `bindOnce` now: sets `Access-Control-Allow-Origin: null` on every response, gates POST (RPC) + GET (SSE upgrade) on a matching `Authorization: Bearer <token>` header against the token captured when the listener bound, returns HTTP `401` with JSON-RPC body `{ code: -32001, message: 'auth-required', data: { reason: 'auth-required' } }` + `WWW-Authenticate: Bearer realm="jim-mcp"` on failure, and emits a `mcp.auth.fail { remote }` log via the existing logger. Shared error envelope module `src/mcp/errors.ts` ships the full FR-19 code table (`-32001` … `-32020`) and named helpers for every reason listed in the spec; barrel re-exports them so future tool features import the helpers directly.

## Files touched

- `src/mcp/errors.ts` — `MCP_ERROR_CODES`, `McpRpcError`, `mcpError(code, reason, opts)`, plus ten named helpers (`authRequired`, `invalidInput`, `pathOutOfVault`, `mappingInvalid`, `workdirMissing`, `phaseMismatch`, `csvParseFailed`, `dbFlushFailed`, `unknownCategory`, `fxUnavailable`).
- `src/mcp/authMiddleware.ts` — bearer-extract regex, constant-time compare, top-level `isAuthorized` gate.
- `src/mcp/server.ts` — request listener now CORS-headers + auth-gates before delegating to `transport.handleRequest`; emits `mcp.auth.fail` log; ships internal-error fallback envelope on transport throw.
- `src/mcp/index.ts` — re-exports the new error + middleware symbols.

## Tests added or updated

- `tests/unit/mcp/errors.test.ts` (12) — code-table match, envelope shape, helper-by-helper code/reason check.
- `tests/unit/mcp/authMiddleware.test.ts` (5) — bearer parsing, length-mismatch reject, constant-time timing (50 k iterations, ratio < 3 between early- and late-mismatch positions), null-expected reject, full happy path.
- `tests/unit/mcp/server.test.ts` (+6 cases) — 401 on POST without auth, 401 on GET/SSE without auth (NFR-11), 401 on wrong bearer, 200 on correct bearer (transport reached), `mcp.auth.fail` log emitted + token never leaks into log lines, `Access-Control-Allow-Origin: null` set on every response.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- Internal-error fallback (when SDK transport throws after auth passes) uses JSON-RPC `-32603 internal-error`, the JSON-RPC standard code, rather than reusing one of the FR-19 codes (which all describe specific reasons). Avoids semantic abuse of, e.g., `-32014 db-flush-failed` for transport-layer faults.
- `extractBearer` accepts any whitespace between `Bearer` and the token (one or more); spec did not pin a regex. Standard `BEARER_PREFIX_RE = /^Bearer\s+(.+)$/` matches RFC 6750 §2.1.

## Assumptions

- Token is ASCII UUIDv4 → UTF-8 buffer length equals string length, so `timingSafeEqual` over equal-length buffers is safe.
- `req.socket.remoteAddress` provides the peer IP (typically `127.0.0.1`); the value is logged as `remote`.
- The internal-error fallback path is reachable only after auth has passed, so failure reporting after the auth gate does not leak rejection details to unauthenticated clients.

## Open questions

- Log-spam policy on repeated auth fails (per-IP throttling) deferred — current behaviour logs every attempt as feature.md default specifies.
- SDK middleware seam: SDK 1.29.0 `StreamableHTTPServerTransport` accepts the request after Node http delivers it; the cleanest insertion point remains the Node http listener (current approach), confirmed against SDK source. No SDK-level interceptor was used.
