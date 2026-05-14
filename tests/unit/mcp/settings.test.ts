import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MCP_SETTINGS,
  formatStatusText,
  normalizeMcpSettings,
  type McpStatus,
} from '@/mcp/settings';

describe('mcp.settings', () => {
  it('default settings are disabled with no port/token', () => {
    expect(DEFAULT_MCP_SETTINGS).toEqual({ enabled: false, port: null, token: null });
  });

  it('normalizeMcpSettings filters invalid input', () => {
    expect(normalizeMcpSettings(null)).toEqual(DEFAULT_MCP_SETTINGS);
    expect(normalizeMcpSettings({ enabled: 'yes' })).toEqual(DEFAULT_MCP_SETTINGS);
    expect(
      normalizeMcpSettings({
        enabled: true,
        port: 25000,
        token: '550e8400-e29b-41d4-a716-446655440000',
      }),
    ).toEqual({
      enabled: true,
      port: 25000,
      token: '550e8400-e29b-41d4-a716-446655440000',
    });
    expect(normalizeMcpSettings({ enabled: true, port: 50, token: 'x' })).toEqual({
      enabled: true,
      port: null,
      token: null,
    });
  });

  it.each<[McpStatus, string]>([
    [{ kind: 'stopped' }, 'stopped'],
    [{ kind: 'enabling' }, 'enabling…'],
    [{ kind: 'running', port: 28475 }, 'running on port 28475'],
    [{ kind: 'stopping' }, 'stopping…'],
    [{ kind: 'regenerating' }, 'regenerating…'],
    [{ kind: 'error', message: 'port 28475 in use' }, 'error: port 28475 in use'],
  ])('formatStatusText(%j) -> %s', (status, expected) => {
    expect(formatStatusText(status)).toBe(expected);
  });
});
