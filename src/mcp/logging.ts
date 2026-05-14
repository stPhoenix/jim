import { McpError } from '@modelcontextprotocol/sdk/types.js';
import type { Logger } from '@/logging/logger';
import type { McpRpcError } from '@/mcp/errors';

export const JIM_MCP_API_VERSION = '1.2' as const;

export type JimMcpApiVersion = typeof JIM_MCP_API_VERSION;

export interface ToolMetaInput {
  readonly since: string;
  readonly deprecatedSince?: string;
}

export interface ToolMeta {
  readonly since: string;
  readonly deprecatedSince?: string;
}

export function toolMeta(input: ToolMetaInput): ToolMeta {
  if (input.deprecatedSince !== undefined) {
    return { since: input.since, deprecatedSince: input.deprecatedSince };
  }
  return { since: input.since };
}

const SENSITIVE_KEYS = ['token', 'authorization', 'auth', 'csvRow', 'description'] as const;

function scrub(payload: unknown): Record<string, unknown> {
  if (typeof payload !== 'object' || payload === null) return {};
  let touched = false;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if ((SENSITIVE_KEYS as readonly string[]).includes(key)) {
      touched = true;
      continue;
    }
    out[key] = value;
  }
  if (!touched) return payload as Record<string, unknown>;
  return out;
}

export interface ServerStartPayload {
  readonly port: number;
}

export interface AuthFailPayload {
  readonly remote: string;
}

export interface ToolInvokeStartPayload {
  readonly tool: string;
  readonly slug?: string;
}

export interface ToolInvokeOkPayload {
  readonly tool: string;
  readonly durationMs: number;
  readonly slug?: string;
}

export interface ToolInvokeErrorPayload {
  readonly tool: string;
  readonly code: number;
  readonly reason: string;
  readonly durationMs: number;
  readonly slug?: string;
  readonly hint?: string;
}

export interface ImportCommitPayload {
  readonly slug: string;
  readonly inserted: number;
  readonly skipped: number;
  readonly failed: number;
  readonly durationMs: number;
}

export class McpLog {
  constructor(private readonly logger: Logger) {}

  serverStart(payload: ServerStartPayload): void {
    this.logger.info('mcp.server.start', scrub(payload));
  }

  serverStop(): void {
    this.logger.info('mcp.server.stop', {});
  }

  authFail(payload: AuthFailPayload): void {
    this.logger.warn('mcp.auth.fail', scrub(payload));
  }

  toolInvokeStart(payload: ToolInvokeStartPayload): void {
    this.logger.info('mcp.tool.invoke.start', scrub(payload));
  }

  toolInvokeOk(payload: ToolInvokeOkPayload): void {
    this.logger.info('mcp.tool.invoke.ok', scrub(payload));
  }

  toolInvokeError(payload: ToolInvokeErrorPayload): void {
    this.logger.error('mcp.tool.invoke.error', scrub(payload));
  }

  importCommit(payload: ImportCommitPayload): void {
    this.logger.info('mcp.import.commit', scrub(payload));
  }
}

export interface WithMcpLogOptions {
  readonly clock?: () => number;
  readonly slug?: string;
}

export function isMcpRpcError(error: unknown): error is McpRpcError {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'number' &&
    typeof (error as { message?: unknown }).message === 'string' &&
    typeof (error as { data?: unknown }).data === 'object' &&
    (error as { data: { reason?: unknown } }).data !== null &&
    typeof (error as { data: { reason?: unknown } }).data.reason === 'string'
  );
}

function extractRpcError(error: unknown): McpRpcError | null {
  if (isMcpRpcError(error)) return error;
  if (
    typeof error === 'object' &&
    error !== null &&
    'rpcError' in (error as Record<string, unknown>)
  ) {
    const rpc = (error as { rpcError?: unknown }).rpcError;
    if (isMcpRpcError(rpc)) return rpc;
  }
  return null;
}

export async function withMcpLog<T>(
  mcpLog: McpLog,
  tool: string,
  fn: () => Promise<T>,
  options: WithMcpLogOptions = {},
): Promise<T> {
  const clock = options.clock ?? (() => Date.now());
  const start = clock();
  mcpLog.toolInvokeStart({ tool, slug: options.slug });
  try {
    const result = await fn();
    mcpLog.toolInvokeOk({
      tool,
      durationMs: clock() - start,
      slug: options.slug,
    });
    return result;
  } catch (error) {
    const durationMs = clock() - start;
    const rpc = extractRpcError(error);
    if (rpc !== null) {
      mcpLog.toolInvokeError({
        tool,
        code: rpc.code,
        reason: rpc.data.reason,
        durationMs,
        slug: options.slug,
        ...(typeof rpc.data.hint === 'string' ? { hint: rpc.data.hint } : {}),
      });
      // Re-throw as SDK McpError so the JSON-RPC client receives the full {code, message, data}
      // payload. Plain Error subclasses are otherwise serialised as -32603 internal-error.
      throw new McpError(rpc.code, rpc.message, rpc.data);
    }
    mcpLog.toolInvokeError({
      tool,
      code: -32603,
      reason: 'internal-error',
      durationMs,
      slug: options.slug,
    });
    throw error;
  }
}
