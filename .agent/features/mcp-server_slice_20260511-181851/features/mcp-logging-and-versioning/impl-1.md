# Impl iteration 1 — F04 mcp-logging-and-versioning

## Summary

Built `src/mcp/logging.ts` containing the canonical `mcp.*` event taxonomy (typed emitters for every FR-20 line), `JIM_MCP_API_VERSION = '1.0'`, `toolMeta({ since, deprecatedSince? })` helper, and `withMcpLog(log, tool, fn, opts)` bracket wrapper that records `durationMs`, reads `code`+`reason` from any thrown MCP RPC envelope, falls back to `-32603 internal-error` for plain `Error` throws, and rethrows to the SDK. `McpLog` scrubs `token` / `authorization` / `auth` / `csvRow` / `description` keys at the emitter boundary (defence-in-depth on top of the logger's always-redact). `JimMcpServer` now uses `McpLog` for the three lifecycle events it owned previously (`mcp.server.start`, `mcp.server.stop`, `mcp.auth.fail`) so the taxonomy is single-sourced.

## Files touched

- `src/mcp/logging.ts` — new typed-emitter module.
- `src/mcp/index.ts` — re-exports `McpLog`, `withMcpLog`, `toolMeta`, `JIM_MCP_API_VERSION`, payload types.
- `src/mcp/server.ts` — routes start/stop/auth-fail through `McpLog`; accepts an optional `mcpLog` override for tests/host wiring.

## Tests added or updated

- `tests/unit/mcp/logging.test.ts` (10 cases):
  - `JIM_MCP_API_VERSION === '1.0'`.
  - `toolMeta` shape (with + without `deprecatedSince`).
  - All 7 FR-20 events emit through the typed surface in order.
  - Sensitive keys (`token`, `csvRow`) scrubbed before logger sees them.
  - `withMcpLog` records `durationMs` from injected clock.
  - `withMcpLog` reads `code`+`reason` from MCP envelope on throw, rethrows.
  - `withMcpLog` falls back to `-32603 internal-error` for plain `Error` throws.
  - `slug` flows through start/ok/error events.
  - `isMcpRpcError` predicate.
  - NFR-10: no log line at any level contains the raw token even when caller leaks it.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

None.

## Assumptions

- The `csvRow` and `description` keys are tagged sensitive at the emitter boundary in addition to the logger's always-redact list, anticipating tool features (F08, F12, F13) that may pass row content unintentionally.
- `withMcpLog` uses `Date.now()` by default; tests inject a synthetic clock to avoid fake-timer dependency.

## Open questions

- Whether `mcp.tool.invoke.warn` should exist — feature.md default is omit; no use case yet.
- Surfacing `apiVersion` in `manifest.json` deferred to v1 per feature.md.
