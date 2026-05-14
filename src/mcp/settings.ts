import { isValidPort } from '@/mcp/port';
import { isValidToken } from '@/mcp/auth';

export interface McpSettings {
  readonly enabled: boolean;
  readonly port: number | null;
  readonly token: string | null;
}

export const DEFAULT_MCP_SETTINGS: McpSettings = {
  enabled: false,
  port: null,
  token: null,
};

export type McpStatus =
  | { readonly kind: 'stopped' }
  | { readonly kind: 'enabling' }
  | { readonly kind: 'running'; readonly port: number }
  | { readonly kind: 'stopping' }
  | { readonly kind: 'regenerating' }
  | { readonly kind: 'error'; readonly message: string };

export const STATUS_STOPPED: McpStatus = { kind: 'stopped' };

export function formatStatusText(status: McpStatus): string {
  switch (status.kind) {
    case 'stopped':
      return 'stopped';
    case 'enabling':
      return 'enabling…';
    case 'running':
      return `running on port ${status.port}`;
    case 'stopping':
      return 'stopping…';
    case 'regenerating':
      return 'regenerating…';
    case 'error':
      return `error: ${status.message}`;
  }
}

export function normalizeMcpSettings(input: unknown): McpSettings {
  if (input === null || typeof input !== 'object') return { ...DEFAULT_MCP_SETTINGS };
  const raw = input as Partial<Record<keyof McpSettings, unknown>>;
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : false,
    port: isValidPort(raw.port) ? raw.port : null,
    token: isValidToken(raw.token) ? raw.token : null,
  };
}
