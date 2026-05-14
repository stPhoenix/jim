# F04 — Logging events + API versioning helpers

## Purpose

Define the canonical `mcp.*` log-event schema once, plumbed through the existing `src/logging/` sink, and the shared `apiVersion` constant + per-tool `_meta.since` helper that every tool registration uses. These cross-cutting concerns live alone so tools downstream get a one-line `import` and stay focused. Covers [`context.md#fr-20`](../../context.md), [`context.md#fr-21`](../../context.md), [`context.md#nfr-10`](../../context.md).

## Scope

In scope

- `src/mcp/logging.ts` (or extension of existing logger) defining typed emitters:
  - `mcp.server.start { port }`
  - `mcp.server.stop`
  - `mcp.auth.fail { remote }`
  - `mcp.tool.invoke.start { tool, slug? }`
  - `mcp.tool.invoke.ok { tool, durationMs }`
  - `mcp.tool.invoke.error { tool, code, reason }`
  - `mcp.import.commit { slug, inserted, skipped, failed, durationMs }`
- Tool-invocation wrapper helper `withMcpLog(toolName, fn)` that brackets every tool execution with `invoke.start`, then either `invoke.ok` (with `durationMs`) or `invoke.error` (with `code`, `reason`).
- API versioning constants: `JIM_MCP_API_VERSION = '1.0'` and `toolMeta({ since: '1.0', deprecatedSince?: string })` helper used at tool registration time.
- Redaction guard: log emitter strips fields tagged sensitive (`token`, raw CSV row content) at any level above `debug`.

Out of scope

- Tool implementations themselves (F06+).
- `vault_info` API version surfacing (F06 calls into `JIM_MCP_API_VERSION` directly).

## Acceptance criteria

1. Every event listed in [`context.md#fr-20`](../../context.md) has a typed emitter; passing the wrong field shape fails `tsc` (FR-20).
2. `withMcpLog` records `durationMs` as wall-clock between start and end of the wrapped function; observed in a unit test under fake timers.
3. On error path, `withMcpLog` extracts `code` and `reason` from the MCP error envelope (from F03) and emits `mcp.tool.invoke.error`; the original error rethrown to the SDK.
4. No log call at `info`, `warn`, or `error` level emits a field tagged sensitive — verified by a logger-spy unit test that asserts redaction (NFR-10).
5. `JIM_MCP_API_VERSION` constant equals `'1.0'` and is consumed by `vault_info` (F06) and every tool's `_meta.since` (FR-21).
6. `toolMeta({ since: '1.0' })` returns the exact `_meta` shape the MCP SDK expects; a deprecated tool can additionally set `deprecatedSince`.

## Dependencies

- Existing logger sink + rotation in [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) under `src/logging/`.
- F03 — error envelope shape (this feature reads `code` + `reason` from it).
- F02 — server module imports the start/stop emitters.

## Implementation notes

- Reuse the project logger, do not roll a new sink — see [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Logging section (`no console.log`, structured key/value).
- Redaction lives at the emitter boundary, not at the sink, so tests can stub the sink without losing the guard.
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): keep emitters small — typed wrappers, not new abstractions.

## Open questions

- Whether `apiVersion` should also live in `manifest.json` for external discoverability. Default: not in v0; revisit if hosts ask for it.
- Whether to expose a `mcp.tool.invoke.warn` event (currently no warn path planned). Default: omit until a use case appears.
