# F02 — MCP server lifecycle + transport

## Purpose

Bring up the actual MCP server over HTTP+SSE inside Jim, using `@modelcontextprotocol/sdk`, bound to `127.0.0.1`. Owns the start/stop/restart state machine wired from F01's settings, the lazy-import of the SDK to protect bundle size, port collision retry, drain on `onunload`, and the `this.mcp.status` writer the settings UI reads from. Covers [`context.md#fr-01`](../../context.md), [`context.md#fr-04`](../../context.md), [`context.md#nfr-01`](../../context.md), [`context.md#nfr-02`](../../context.md), [`context.md#nfr-06`](../../context.md), [`context.md#nfr-11`](../../context.md).

## Scope

In scope

- `src/mcp/server.ts` exposing `start()`, `stop()`, `restart()`, `status`.
- Lazy `import('@modelcontextprotocol/sdk/...')` inside `start()` — never at module top.
- HTTP+SSE bootstrap on `127.0.0.1`, paths matching SDK defaults (root `/mcp`, SSE `/mcp/sse`, RPC `/mcp/messages` or whatever the SDK ships).
- Port-in-use retry (next 3 ports for random selection; explicit user override fails fast — see OQ-06 default).
- Async start that does **not** block `Plugin.onload` (FR-01).
- `onunload` drain (≤5 s grace), close SSE streams, stop server, log `mcp.server.stop`.
- Write `this.mcp.status` to `running on port <n>` / `stopped` / `error: <msg>` so the settings UI in F01 renders correctly.
- Hook tool + prompt registration extension points (empty in this feature; populated by F03+F06+F15).
- Surface `Notice` "Jim MCP port unavailable; configure manually in settings." on persistent port failure.

Out of scope

- Auth check on incoming requests (F03 owns the middleware).
- Any tool implementation (F06+).
- Prompt registration (F15).
- Settings UI controls (F01 owns them; this feature is invoked by F01's callbacks).

## Acceptance criteria

1. `start()` is called from `Plugin.onload` only when `mcp.enabled === true`; runs async; `onload` completes within Obsidian's expected window irrespective of server readiness (FR-01).
2. `start()` lazy-imports `@modelcontextprotocol/sdk`; the initial production bundle size delta vs current `main.js` budget is < 100 KB or the SDK import is deferred to first MCP-enabled load — verified by a bundle-size check in CI (NFR-01).
3. Server bootstrap completes (status `running on port <n>`) within < 200 ms of `start()` resolution on a warm cache (NFR-02). Measured with the existing logger's `durationMs` field; the test asserts on a synthetic run.
4. Server binds to `127.0.0.1` only — any attempt to bind `0.0.0.0` or an external interface is rejected at config time (NFR-06).
5. `127.0.0.1` enforcement applies to the SSE handshake as well as RPC requests; SSE upgrade routed through the same listener (NFR-11).
6. Port resolution: if `mcp.port` is unset, pick a random integer in `[20000, 40000)`; if in use, try next 3 ports; if all 4 are in use, set `status = "error: port <n> in use"`, surface `Notice` once, leave server stopped (FR-02). If `mcp.port` is an explicit override, attempt once and fail fast on bind error (OQ-06 default).
7. `stop()` initiates drain (≤5 s grace) of in-flight requests, closes SSE streams, releases the listener, sets `status = "stopped"`, logs `mcp.server.stop` (FR-01).
8. `restart()` runs `stop()` then `start()` and is the entry point used by F01's Regenerate button.
9. Server **never** restarts on settings changes other than token/port (FR-04 / Decision §6).
10. Hot-reload-safe: a second `start()` while already running is a no-op (idempotent); a `stop()` while already stopped is a no-op.
11. Paths used (`/mcp`, `/mcp/sse`, `/mcp/messages`) come from SDK defaults — no path strings are invented; if SDK defaults differ at the chosen version, the constants are read from SDK exports rather than hard-coded.

## Dependencies

- F01 — provides `mcp.enabled`, `mcp.port`, `mcp.token`, and the `this.mcp` surface this feature writes `status` into.
- Logger from [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Logging section — events emitted are `mcp.server.start { port }` and `mcp.server.stop` per [`context.md#fr-20`](../../context.md) (full event taxonomy lands in F04).
- Existing plugin lifecycle hooks `onload` / `onunload` per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Obsidian-Plugin-Patterns.

## Implementation notes

- File location `src/mcp/server.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- Bundle externalization: see [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) Externals + Bundle Budget — SDK is **not** in `external`; rely on lazy `import()` to keep it out of the warm bundle path.
- Async + cleanup obligations: see [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Async-&-Concurrency (every `async` awaited or `.catch(logger.error)`; `AbortController` for in-flight requests; explicit timeouts).
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md) — use the SDK's server class lifecycle and default paths; do not roll a custom HTTP/SSE harness.
- Single DB-handle invariant during flush (FR-23 deferred to F13, but `start()` already coexists with `FinanceDb` — no additional handle is acquired here).

## Open questions

- **OQ-06** Confirm behaviour for explicit user-overridden port collision (fail fast vs same retry). Default chosen: fail fast.
- Bundle measurement methodology — `esbuild --analyze` summary vs `wc -c dist/main.js`? Defer to the implementor; either is acceptable provided the check fails CI when budget breaks.
