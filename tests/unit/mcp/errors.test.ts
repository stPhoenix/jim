import { describe, expect, it } from 'vitest';
import {
  MCP_ERROR_CODES,
  authRequired,
  csvParseFailed,
  dbFlushFailed,
  fxUnavailable,
  invalidInput,
  mappingInvalid,
  mcpError,
  pathOutOfVault,
  phaseMismatch,
  unknownCategory,
  workdirMissing,
} from '@/mcp/errors';

describe('mcp.errors', () => {
  it('exposes the SRS code table verbatim', () => {
    expect(MCP_ERROR_CODES).toEqual({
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
    });
  });

  it('mcpError shapes the envelope with reason + optional hint + details', () => {
    expect(mcpError(-32011, 'mapping-invalid')).toEqual({
      code: -32011,
      message: 'mapping-invalid',
      data: { reason: 'mapping-invalid' },
    });
    expect(
      mcpError(-32011, 'mapping-invalid', {
        hint: 'check field names',
        details: ['date'],
      }),
    ).toEqual({
      code: -32011,
      message: 'mapping-invalid: check field names — details=["date"]',
      data: {
        reason: 'mapping-invalid',
        hint: 'check field names',
        details: ['date'],
      },
    });
  });

  it('mcpError folds only hint into message when details is absent', () => {
    expect(mcpError(-32011, 'mapping-invalid', { hint: 'check field names' })).toEqual({
      code: -32011,
      message: 'mapping-invalid: check field names',
      data: { reason: 'mapping-invalid', hint: 'check field names' },
    });
  });

  it('mcpError truncates oversized details in message but keeps full payload in data', () => {
    const big = Array.from({ length: 200 }, (_, i) => `header-${i}`);
    const err = mcpError(-32011, 'mapping-invalid', { hint: 'unknown headers', details: big });
    expect(err.message.startsWith('mapping-invalid: unknown headers — details=')).toBe(true);
    expect(err.message.endsWith('…(truncated)')).toBe(true);
    expect(err.data.details).toEqual(big);
  });

  it.each([
    [authRequired, -32001, 'auth-required'],
    [invalidInput, -32602, 'invalid-input'],
    [pathOutOfVault, -32016, 'path-out-of-vault'],
    [mappingInvalid, -32011, 'mapping-invalid'],
    [workdirMissing, -32012, 'workdir-missing'],
    [phaseMismatch, -32013, 'phase-mismatch'],
    [csvParseFailed, -32010, 'csv-parse-failed'],
    [dbFlushFailed, -32014, 'db-flush-failed'],
    [unknownCategory, -32017, 'unknown-category'],
    [fxUnavailable, -32020, 'fx-unavailable'],
  ])('helper produces code %i', (helper, code, reason) => {
    const err = helper();
    expect(err.code).toBe(code);
    expect(err.data.reason).toBe(reason);
  });
});
