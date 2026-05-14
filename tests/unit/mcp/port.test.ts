import { describe, expect, it } from 'vitest';
import { MCP_PORT_MAX, MCP_PORT_MIN, generatePort, isValidPort, parsePortInput } from '@/mcp/port';

describe('mcp.port', () => {
  it('generatePort stays in [20000, 40000)', () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePort();
      expect(p).toBeGreaterThanOrEqual(MCP_PORT_MIN);
      expect(p).toBeLessThan(MCP_PORT_MAX);
      expect(Number.isInteger(p)).toBe(true);
    }
  });

  it('generatePort honors an injected rng for determinism', () => {
    expect(generatePort(() => 0)).toBe(MCP_PORT_MIN);
    expect(generatePort(() => 0.999999)).toBe(MCP_PORT_MAX - 1);
  });

  it('isValidPort enforces integer range', () => {
    expect(isValidPort(MCP_PORT_MIN)).toBe(true);
    expect(isValidPort(MCP_PORT_MAX - 1)).toBe(true);
    expect(isValidPort(MCP_PORT_MAX)).toBe(false);
    expect(isValidPort(MCP_PORT_MIN - 1)).toBe(false);
    expect(isValidPort(25000.5)).toBe(false);
    expect(isValidPort('25000')).toBe(false);
    expect(isValidPort(null)).toBe(false);
  });

  it('parsePortInput recognizes empty / ok / error', () => {
    expect(parsePortInput('')).toEqual({ kind: 'empty' });
    expect(parsePortInput('   ')).toEqual({ kind: 'empty' });
    expect(parsePortInput('25000')).toEqual({ kind: 'ok', port: 25000 });
    const lo = parsePortInput('100');
    expect(lo.kind).toBe('error');
    const bad = parsePortInput('abc');
    expect(bad.kind).toBe('error');
    const hi = parsePortInput(String(MCP_PORT_MAX));
    expect(hi.kind).toBe('error');
  });
});
