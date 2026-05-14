# F03 — Auth middleware + JSON-RPC error scaffold

## Purpose

Gate every HTTP request — including the SSE upgrade handshake — on `Authorization: Bearer <token>`, where `<token>` matches the stored `mcp.token`. Build the shared MCP JSON-RPC error envelope (`code`, `message`, `data: { reason, hint?, details? }`) that every tool reuses. Together these two concerns form the security/error spine for everything downstream. Covers [`context.md#fr-03`](../../context.md), [`context.md#fr-19`](../../context.md), [`context.md#nfr-11`](../../context.md).

## Scope

In scope

- HTTP middleware that intercepts every incoming request to the MCP server (RPC + SSE), reads `Authorization`, compares against `mcp.token` from F01.
- On mismatch / missing: HTTP `401` response with JSON-RPC error body `{ code: -32001, message: 'auth-required', data: { reason: 'auth-required' } }`. Emit `mcp.auth.fail { remote }` (defer event taxonomy to F04; emit through the standard logger).
- Reject `Access-Control-Allow-Origin: null` is set on every response (CORS guard).
- Constant-time token comparison helper (avoid wall-clock leak).
- Shared error helpers in `src/mcp/errors.ts` or co-located in `src/mcp/server.ts`: `mcpError(code, reason, opts)` returning the JSON-RPC error shape; reusable from every tool.
- Code table constants for all error codes listed in [`context.md#fr-19`](../../context.md): `-32001 auth-required`, `-32602 invalid-input`, `-32010 csv-parse-failed`, `-32011 mapping-invalid`, `-32012 workdir-missing`, `-32013 phase-mismatch`, `-32014 db-flush-failed`, `-32016 path-out-of-vault`, `-32017 unknown-category`, `-32020 fx-unavailable`.

Out of scope

- Token rotation flow (F01 + F02 own restart).
- Logging event taxonomy + redaction (F04 — this feature emits via the shared logger but does not define the event schema).
- Any tool-specific error usage (F08+).

## Acceptance criteria

1. Every HTTP request (RPC + SSE upgrade) without a matching bearer token is rejected with HTTP `401` and JSON-RPC body `{ code: -32001, message: 'auth-required', data: { reason: 'auth-required' } }` (FR-03, NFR-11).
2. Token comparison is constant-time; a unit test asserts comparison cost is independent of where the first mismatching byte sits.
3. Auth applies to the SSE handshake — a curl with no header to `/mcp/sse` receives `401`, not a stream (NFR-11).
4. `mcp.auth.fail` log event is emitted on every failure, carrying `remote` (peer IP / `127.0.0.1`). The full event schema is owned by F04; F03 just invokes the logger.
5. Error helper `mcpError(code, reason, opts?)` produces the envelope `{ code, message, data: { reason, hint?, details? } }`. Helpers exposed for `invalidInput`, `pathOutOfVault`, `mappingInvalid`, `workdirMissing`, `phaseMismatch`, `csvParseFailed`, `dbFlushFailed`, `unknownCategory`, `fxUnavailable`.
6. Response sets `Access-Control-Allow-Origin: null` explicitly on every response.
7. No token value ever appears in any log line, even on failure (NFR-10 deferred to F04; this feature still avoids logging the token).

## Dependencies

- F02 — provides the listener / SDK server instance the middleware hooks onto.
- F01 — provides the source-of-truth `mcp.token` against which we compare.
- Logger from [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Logging section.

## Implementation notes

- Middleware lives in `src/mcp/auth.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- Error helper module: prefer co-locating in `src/mcp/schemas.ts` per project structure, or split into `errors.ts` if `schemas.ts` grows past ~200 lines. Defer to implementor.
- Follow [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Error-Handling (typed `Result<T, E>`, never swallow, log at `error`).
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): if `@modelcontextprotocol/sdk` exposes a middleware/interceptor seam, use it; only roll a custom HTTP handler if no seam exists.
- Constant-time compare: prefer Node's `crypto.timingSafeEqual` (Electron exposes Node built-ins).

## Open questions

- Does the SDK's HTTP transport expose a middleware-style hook, or do we need to wrap its listener factory? Implementor decides after reading SDK source at the pinned version.
- Whether to log a single `mcp.auth.fail` per IP+window vs every attempt (rate-limit of logs only, not auth). Default: every attempt; revisit if log spam.
