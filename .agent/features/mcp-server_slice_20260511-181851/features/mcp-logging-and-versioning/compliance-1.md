# Compliance iteration 1 — F04 mcp-logging-and-versioning

## Acceptance criteria

- AC1 (typed emitter for every FR-20 event): PASS — `src/mcp/logging.ts:74` (`McpLog.serverStart`), `:78` (`serverStop`), `:82` (`authFail`), `:86` (`toolInvokeStart`), `:90` (`toolInvokeOk`), `:94` (`toolInvokeError`), `:98` (`importCommit`). Each takes a typed payload. Test `tests/unit/mcp/logging.test.ts:42` ("emits canonical events for each FR-20 entry").
- AC2 (`withMcpLog` records wall-clock `durationMs`): PASS — `src/mcp/logging.ts:124` (`const durationMs = clock() - start`). Test `tests/unit/mcp/logging.test.ts:73` ("records durationMs via injected clock") asserts `"durationMs":57`.
- AC3 (error path reads `code`+`reason` from envelope; rethrows): PASS — `src/mcp/logging.ts:128` `if (isMcpRpcError(error)) { mcpLog.toolInvokeError({ tool, code: error.code, reason: error.data.reason, ... }) ... throw error;`. Test `tests/unit/mcp/logging.test.ts:88` ("emits invoke.error with code+reason from MCP envelope and rethrows").
- AC4 (no info/warn/error level emits sensitive fields): PASS — `scrub()` strips sensitive keys before passing to the underlying logger. Test `tests/unit/mcp/logging.test.ts:62` ("scrubs sensitive keys") + `:135` ("never emits token at any level").
- AC5 (`JIM_MCP_API_VERSION === '1.0'`): PASS — `src/mcp/logging.ts:4`. Test `tests/unit/mcp/logging.test.ts:21`. F06 will consume it; the constant is exported through `@/mcp`.
- AC6 (`toolMeta` returns `_meta` shape with optional `deprecatedSince`): PASS — `src/mcp/logging.ts:15`. Test `tests/unit/mcp/logging.test.ts:25` asserts both forms + absence of `deprecatedSince` key when not provided.

## Scope coverage

- In scope "Typed emitters for all 7 FR-20 events": PASS — see AC1.
- In scope "`withMcpLog` brackets every tool execution": PASS — `withMcpLog` is the canonical wrapper; F06+ will use it.
- In scope "API version constants + `toolMeta` helper": PASS — `JIM_MCP_API_VERSION`, `toolMeta`.
- In scope "Redaction guard at emitter boundary": PASS — `scrub()` is invoked before every `logger.*` call.

## Out-of-scope audit

- "Tool implementations themselves": CLEAN — none added.
- "`vault_info` API version surfacing (F06)": CLEAN — F06 will import `JIM_MCP_API_VERSION` directly.

## Integration gate (§5.3.1)

Entry point scanned: `src/main.ts`.

Modules created: `src/mcp/logging.ts`. Anchors: `McpLog`, `JIM_MCP_API_VERSION`, `toolMeta`, `withMcpLog`, `isMcpRpcError`, `ServerStartPayload`, etc.

Wired into `src/mcp/server.ts` via `import { McpLog } from '@/mcp/logging'` → consumed in the constructor and emitter sites. `server.ts` is reachable from `main.ts` (established in F02).

Verdict: gate PASS.

## Stub-body gate (§5.3.2)

No stubs. `scrub`, `withMcpLog`, `McpLog` methods all have functional bodies.

Verdict: gate PASS.

## Storybook coverage gate (§5.3.3)

No new UI component files. Gate skipped.

## QA aggregate

`qa-1.md` verdict: PASS — typecheck 0, lint 0, 297 tests, build 1167.7 KB / 1280 KB.

## Verdict: PASS
