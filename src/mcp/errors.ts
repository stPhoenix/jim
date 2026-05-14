export const MCP_ERROR_CODES = {
  AUTH_REQUIRED: -32001,
  INVALID_INPUT: -32602,
  CSV_PARSE_FAILED: -32010,
  MAPPING_INVALID: -32011,
  WORKDIR_MISSING: -32012,
  PHASE_MISMATCH: -32013,
  DB_FLUSH_FAILED: -32014,
  PATH_OUT_OF_VAULT: -32016,
  UNKNOWN_CATEGORY: -32017,
  FX_UNAVAILABLE: -32020,
} as const;

export type McpErrorCode = (typeof MCP_ERROR_CODES)[keyof typeof MCP_ERROR_CODES];

export interface McpErrorData {
  readonly reason: string;
  readonly hint?: string;
  readonly details?: unknown;
}

export interface McpRpcError {
  readonly code: number;
  readonly message: string;
  readonly data: McpErrorData;
}

export interface McpErrorOptions {
  readonly hint?: string;
  readonly details?: unknown;
}

export function mcpError(code: number, reason: string, opts?: McpErrorOptions): McpRpcError {
  const data: McpErrorData = {
    reason,
    ...(opts?.hint !== undefined ? { hint: opts.hint } : {}),
    ...(opts?.details !== undefined ? { details: opts.details } : {}),
  };
  return { code, message: buildMessage(reason, opts?.hint, opts?.details), data };
}

const MAX_DETAILS_CHARS = 600;

function buildMessage(reason: string, hint: unknown, details: unknown): string {
  let message = reason;
  if (typeof hint === 'string' && hint.length > 0) message += `: ${hint}`;
  const detailsText = stringifyDetails(details);
  if (detailsText.length > 0) message += ` — details=${detailsText}`;
  return message;
}

function stringifyDetails(details: unknown): string {
  if (details === undefined) return '';
  let text: string;
  try {
    text = typeof details === 'string' ? details : JSON.stringify(details);
  } catch {
    return '';
  }
  if (typeof text !== 'string' || text.length === 0) return '';
  return text.length > MAX_DETAILS_CHARS ? `${text.slice(0, MAX_DETAILS_CHARS)}…(truncated)` : text;
}

export const authRequired = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.AUTH_REQUIRED, 'auth-required', opts);
export const invalidInput = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.INVALID_INPUT, 'invalid-input', opts);
export const pathOutOfVault = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.PATH_OUT_OF_VAULT, 'path-out-of-vault', opts);
export const mappingInvalid = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.MAPPING_INVALID, 'mapping-invalid', opts);
export const workdirMissing = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.WORKDIR_MISSING, 'workdir-missing', opts);
export const phaseMismatch = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.PHASE_MISMATCH, 'phase-mismatch', opts);
export const csvParseFailed = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.CSV_PARSE_FAILED, 'csv-parse-failed', opts);
export const dbFlushFailed = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.DB_FLUSH_FAILED, 'db-flush-failed', opts);
export const unknownCategory = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.UNKNOWN_CATEGORY, 'unknown-category', opts);
export const fxUnavailable = (opts?: McpErrorOptions): McpRpcError =>
  mcpError(MCP_ERROR_CODES.FX_UNAVAILABLE, 'fx-unavailable', opts);
