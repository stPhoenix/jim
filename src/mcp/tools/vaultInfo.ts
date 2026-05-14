import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';

export interface VaultInfoDeps {
  readonly vaultName: () => string;
  readonly vaultPath: () => string;
  readonly jimVersion: () => string;
  readonly mcpLog: McpLog;
}

export interface VaultInfoResult {
  readonly vaultName: string;
  readonly vaultPath: string;
  readonly jimVersion: string;
  readonly apiVersion: string;
}

export const VAULT_INFO_NAME = 'vault_info';

export function buildVaultInfo(deps: VaultInfoDeps): VaultInfoResult {
  return {
    vaultName: deps.vaultName(),
    vaultPath: deps.vaultPath(),
    jimVersion: deps.jimVersion(),
    apiVersion: JIM_MCP_API_VERSION,
  };
}

export function vaultInfoConfig(): Record<string, unknown> {
  return {
    title: 'vault_info',
    description:
      'Returns Jim vault metadata (vaultName, vaultPath, jimVersion, apiVersion). Sanity-check tool for hosts.',
    inputSchema: {},
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function vaultInfoHandler(deps: VaultInfoDeps): () => Promise<unknown> {
  return async () => {
    return withMcpLog(deps.mcpLog, VAULT_INFO_NAME, async () => {
      const result = buildVaultInfo(deps);
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      };
    });
  };
}

export function registerVaultInfoTool(server: JimMcpServer, deps: VaultInfoDeps): void {
  server.registerTool(VAULT_INFO_NAME, vaultInfoConfig(), vaultInfoHandler(deps));
}
