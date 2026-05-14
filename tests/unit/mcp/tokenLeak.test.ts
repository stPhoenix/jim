import { describe, expect, it } from 'vitest';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpRuntime } from '@/mcp/runtime';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

const flush = () => new Promise((r) => setImmediate(r));

describe('mcp token leakage (NFR-10)', () => {
  it('no log line at any level contains the raw token', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, minLevel: 'debug' });
    const runtime = new McpRuntime({ logger, persist: async () => undefined });
    await runtime.setEnabled(true);
    await runtime.setPort(28475);
    await runtime.regenerateToken();
    runtime.markRunning(28475);
    runtime.markError('port 28475 in use');
    await runtime.setEnabled(false);
    await flush();
    const token = runtime.getSnapshot().token;
    expect(typeof token === 'string').toBe(true);
    expect(sink.lines.length).toBeGreaterThan(0);
    for (const line of sink.lines) {
      expect(line).not.toContain(token!);
    }
  });

  it('logger.always-redact strips token / authorization at every level', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, minLevel: 'debug' });
    const t = '550e8400-e29b-41d4-a716-446655440000';
    logger.debug('mcp.debug', { token: t, port: 28475 });
    logger.info('mcp.info', { authorization: `Bearer ${t}`, ok: true });
    logger.warn('mcp.warn', { auth: t });
    logger.error('mcp.error', { token: t });
    await flush();
    expect(sink.lines).toHaveLength(4);
    for (const line of sink.lines) {
      expect(line).not.toContain(t);
      expect(line).not.toContain('Bearer');
    }
  });
});
