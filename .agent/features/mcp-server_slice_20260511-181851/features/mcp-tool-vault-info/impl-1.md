# Impl iteration 1 — F06 mcp-tool-vault-info

## Summary

Added the first MCP tool. `src/mcp/tools/vaultInfo.ts` exports `buildVaultInfo`, `vaultInfoConfig`, `vaultInfoHandler`, and `registerVaultInfoTool(server, deps)`. The handler returns `{ vaultName, vaultPath, jimVersion, apiVersion: '1.0' }` both as JSON text content and as `structuredContent` (SDK output schema friendly). Execution is bracketed by `withMcpLog('vault_info', fn)` so start/ok/error events fire automatically. Registration uses `_meta: toolMeta({ since: JIM_MCP_API_VERSION })`. `main.ts` instantiates a shared `McpLog`, passes it to `JimMcpServer`, then registers `vault_info` via `registerVaultInfoTool` so the tool is wired before `JimMcpServer.start()` ever runs.

## Files touched

- `src/mcp/tools/vaultInfo.ts` — new tool module.
- `src/main.ts` — shared `McpLog` + `registerVaultInfoTool` wiring + `getVaultBasePath` helper.

## Tests added or updated

- `tests/unit/mcp/tools.vaultInfo.test.ts` (4): payload shape, `_meta.since === '1.0'`, tool name, handler emits invoke.start + invoke.ok via `McpLog`.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

None.

## Assumptions

- `app.vault.adapter.getBasePath?.()` is the canonical Obsidian-desktop accessor; `getVaultBasePath` falls back to `.basePath` (older Obsidian releases) and then `app.vault.getName()` (last resort — the live-vault name was the only reliable string the SRS guaranteed).

## Open questions

None.
