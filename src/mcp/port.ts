export const MCP_PORT_MIN = 20_000;
export const MCP_PORT_MAX = 40_000;

export function generatePort(rng: () => number = Math.random): number {
  const span = MCP_PORT_MAX - MCP_PORT_MIN;
  return MCP_PORT_MIN + Math.floor(rng() * span);
}

export function isValidPort(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MCP_PORT_MIN &&
    value < MCP_PORT_MAX
  );
}

export function parsePortInput(
  raw: string,
): { kind: 'empty' } | { kind: 'ok'; port: number } | { kind: 'error'; reason: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { kind: 'empty' };
  if (!/^[0-9]+$/.test(trimmed))
    return { kind: 'error', reason: 'Port must be a positive integer.' };
  const n = Number.parseInt(trimmed, 10);
  if (!isValidPort(n)) {
    return {
      kind: 'error',
      reason: `Port must be between ${MCP_PORT_MIN} and ${MCP_PORT_MAX - 1}.`,
    };
  }
  return { kind: 'ok', port: n };
}
