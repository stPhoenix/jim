# F06 — Tool `vault_info`

## Purpose

The first end-to-end MCP call. Returns vault metadata + `apiVersion: "1.0"` so a host can verify it is connected to the right vault before driving the import flow. Trivial logic, but it forces the auth + lifecycle + logging + tool-registration plumbing to all converge on a single working call. Covers [`context.md#fr-06`](../../context.md).

## Scope

In scope

- Register tool `vault_info` with the SDK on server start.
- Input schema: empty object (Zod).
- Output: `{ vaultName: string, vaultPath: string, jimVersion: string, apiVersion: string }`.
- Wrap execution in F04's `withMcpLog('vault_info', fn)`.
- Attach `_meta: { since: '1.0' }` to the registration.

Out of scope

- Anything else.

## Acceptance criteria

1. Returns the live vault name (`app.vault.getName()`), absolute root (`app.vault.adapter.getBasePath?.()` or equivalent), `jimVersion` from `manifest.json`, and `apiVersion === JIM_MCP_API_VERSION` (`'1.0'`). Never errors under normal conditions (FR-06).
2. Auth gate from F03 fires before this tool runs — an unauthenticated call returns `-32001`, not vault metadata.
3. Tool `_meta.since === '1.0'` (FR-21).
4. Tool invocation emits `mcp.tool.invoke.start { tool: 'vault_info' }` and `mcp.tool.invoke.ok { tool: 'vault_info', durationMs }`.

## Dependencies

- F02 — server registration seam.
- F03 — auth middleware (transparently in front).
- F04 — logging wrapper + `JIM_MCP_API_VERSION` constant.

## Implementation notes

- Tool lives at `src/mcp/tools/vaultInfo.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- Vault-name + path access goes through the Obsidian API per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Obsidian-Plugin-Patterns; do not reach into adapter privates.
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): use the SDK's tool-registration API; do not invent a registry.

## Open questions

- Obsidian's public surface for the absolute vault path varies between versions; if `app.vault.adapter.getBasePath` is not present, fall back to `(app.vault.adapter as FileSystemAdapter).basePath`. Confirm at implementation.
