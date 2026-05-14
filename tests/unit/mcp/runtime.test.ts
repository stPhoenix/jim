import { describe, expect, it, vi } from 'vitest';
import { McpRuntime, createMcpPublic } from '@/mcp/runtime';
import { isValidPort } from '@/mcp/port';
import { isValidToken } from '@/mcp/auth';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

function makeRuntime() {
  const sink = new MemorySink();
  const logger = new Logger({ sink, minLevel: 'debug' });
  const persisted: Array<{ enabled: boolean; port: number | null; token: string | null }> = [];
  const runtime = new McpRuntime({
    persist: async (s) => {
      persisted.push({ enabled: s.enabled, port: s.port, token: s.token });
    },
    logger,
  });
  return { runtime, persisted, sink, logger };
}

describe('McpRuntime', () => {
  it('enable generates port + token, persists, and reports enabling status', async () => {
    const { runtime, persisted } = makeRuntime();
    await runtime.setEnabled(true);
    const snap = runtime.getSnapshot();
    expect(snap.enabled).toBe(true);
    expect(isValidPort(snap.port!)).toBe(true);
    expect(isValidToken(snap.token!)).toBe(true);
    expect(snap.status.kind).toBe('enabling');
    expect(persisted).toHaveLength(1);
    expect(persisted[0]?.enabled).toBe(true);
    expect(persisted[0]?.port).toBe(snap.port);
    expect(persisted[0]?.token).toBe(snap.token);
  });

  it('disable retains token + port and transitions through stopping → stopped', async () => {
    const { runtime } = makeRuntime();
    await runtime.setEnabled(true);
    const before = runtime.getSnapshot();
    await runtime.setEnabled(false);
    const after = runtime.getSnapshot();
    expect(after.enabled).toBe(false);
    expect(after.port).toBe(before.port);
    expect(after.token).toBe(before.token);
    expect(after.status.kind).toBe('stopped');
  });

  it('setPort rejects out-of-range values and accepts valid ones', async () => {
    const { runtime, persisted } = makeRuntime();
    await runtime.setEnabled(true);
    persisted.length = 0;
    await runtime.setPort(50);
    expect(runtime.getSnapshot().port).not.toBe(50);
    expect(persisted).toHaveLength(0);
    await runtime.setPort(28475);
    expect(runtime.getSnapshot().port).toBe(28475);
    expect(persisted).toHaveLength(1);
  });

  it('regenerateToken rotates UUID and emits regenerating then enabling', async () => {
    const { runtime } = makeRuntime();
    await runtime.setEnabled(true);
    const before = runtime.getSnapshot().token;
    const seenStatuses: string[] = [];
    runtime.subscribe(() => seenStatuses.push(runtime.getSnapshot().status.kind));
    await runtime.regenerateToken();
    const after = runtime.getSnapshot().token;
    expect(after).not.toBe(before);
    expect(isValidToken(after!)).toBe(true);
    expect(seenStatuses).toContain('regenerating');
    expect(seenStatuses[seenStatuses.length - 1]).toBe('enabling');
  });

  it('markRunning / markError / markStopped flip status', async () => {
    const { runtime } = makeRuntime();
    await runtime.setEnabled(true);
    runtime.markRunning(28475);
    expect(runtime.getSnapshot().status).toEqual({ kind: 'running', port: 28475 });
    runtime.markError('port 28475 in use');
    expect(runtime.getSnapshot().status).toEqual({
      kind: 'error',
      message: 'port 28475 in use',
    });
    runtime.markStopped();
    expect(runtime.getSnapshot().status.kind).toBe('stopped');
  });

  it('subscribers fire on every state change and can unsubscribe', async () => {
    const { runtime } = makeRuntime();
    const listener = vi.fn();
    const unsubscribe = runtime.subscribe(listener);
    await runtime.setEnabled(true);
    const before = listener.mock.calls.length;
    expect(before).toBeGreaterThan(0);
    unsubscribe();
    await runtime.setPort(28475);
    expect(listener.mock.calls.length).toBe(before);
  });

  it('createMcpPublic exposes only port/token/status/onStatusChange', async () => {
    const { runtime } = makeRuntime();
    const pub = createMcpPublic(runtime);
    expect(Object.keys(pub).sort()).toEqual(['onStatusChange', 'port', 'status', 'token'].sort());
    expect(pub.port).toBe(null);
    expect(pub.token).toBe(null);
    expect(pub.status.kind).toBe('stopped');
    let lastSeen: unknown = null;
    const unsub = pub.onStatusChange((s) => {
      lastSeen = s;
    });
    await runtime.setEnabled(true);
    expect(lastSeen).toEqual({ kind: 'enabling' });
    unsub();
  });
});
