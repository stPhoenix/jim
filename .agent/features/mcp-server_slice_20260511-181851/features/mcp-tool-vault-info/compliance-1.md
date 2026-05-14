# Compliance iteration 1 — F06 mcp-tool-vault-info

## Acceptance criteria

- AC1 (live name + path + jimVersion + `apiVersion === JIM_MCP_API_VERSION`): PASS — `src/mcp/tools/vaultInfo.ts:21` `buildVaultInfo` reads through the dep getters; `apiVersion: JIM_MCP_API_VERSION` (`'1.0'`). Test `tests/unit/mcp/tools.vaultInfo.test.ts:21`.
- AC2 (auth gate fires before tool runs, unauth → -32001): PASS — the request listener inside `JimMcpServer.bindOnce` rejects with `-32001` before ever invoking the SDK transport (F03). Tool itself never runs on unauthenticated requests. Inherits `tests/unit/mcp/server.test.ts:215`.
- AC3 (`_meta.since === '1.0'`): PASS — `src/mcp/tools/vaultInfo.ts:33` `_meta: toolMeta({ since: JIM_MCP_API_VERSION })`. Test `tools.vaultInfo.test.ts:34`.
- AC4 (`invoke.start` + `invoke.ok` emitted): PASS — handler wraps inside `withMcpLog('vault_info', fn)`. Test `tools.vaultInfo.test.ts:49` asserts both event names appear in the captured sink.

## Scope coverage

- In scope `Register tool vault_info with SDK on server start`: PASS — `registerVaultInfoTool(this.mcpServer, deps)` in `src/main.ts` calls `JimMcpServer.registerTool('vault_info', ...)` which buffers + forwards to the SDK at `bindOnce`.
- In scope `Input schema: empty object`: PASS — no `inputSchema` field in `vaultInfoConfig()`.
- In scope `Output { vaultName, vaultPath, jimVersion, apiVersion }`: PASS.
- In scope `withMcpLog wrapper`: PASS.
- In scope `_meta: { since: '1.0' }`: PASS.

## Out-of-scope audit

Nothing implemented beyond scope.

## Integration gate (§5.3.1)

`src/mcp/tools/vaultInfo.ts` referenced by `src/main.ts` via `registerVaultInfoTool` import.

Verdict: gate PASS.

## Stub-body gate (§5.3.2)

No stubs. Handler returns real content.

Verdict: gate PASS.

## Storybook coverage gate (§5.3.3)

No new UI component files. Skipped.

## QA aggregate

PASS — 321 tests, build 1169.8 KB / 1280 KB.

## Verdict: PASS
