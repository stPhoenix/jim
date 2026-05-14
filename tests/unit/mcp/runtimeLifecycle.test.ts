import { describe, expect, it, vi } from 'vitest';
import { McpRuntime, type McpLifecycle } from '@/mcp/runtime';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

function fakeLifecycle(overrides: Partial<McpLifecycle> = {}): McpLifecycle {
  return {
    onEnable: vi.fn(async ({ requestedPort }) => ({ kind: 'ok' as const, port: requestedPort })),
    onDisable: vi.fn(async () => undefined),
    onRotateToken: vi.fn(async ({ requestedPort }) => ({
      kind: 'ok' as const,
      port: requestedPort,
    })),
    ...overrides,
  };
}

function makeRuntime(lifecycle?: McpLifecycle) {
  const sink = new MemorySink();
  const logger = new Logger({ sink, minLevel: 'debug' });
  const runtime = new McpRuntime({
    persist: async () => undefined,
    logger,
    lifecycle,
  });
  return { runtime, sink };
}

describe('McpRuntime lifecycle integration', () => {
  it('setEnabled(true) calls onEnable with mode=random when port is null', async () => {
    const lifecycle = fakeLifecycle();
    const { runtime } = makeRuntime(lifecycle);
    await runtime.setEnabled(true);
    expect(lifecycle.onEnable).toHaveBeenCalledTimes(1);
    const args = (lifecycle.onEnable as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(args.mode).toBe('random');
    expect(runtime.getSnapshot().status.kind).toBe('running');
  });

  it('setEnabled(true) calls onEnable with mode=override when port is set', async () => {
    const lifecycle = fakeLifecycle();
    const { runtime } = makeRuntime(lifecycle);
    await runtime.setPort(28475);
    await runtime.setEnabled(true);
    const args = (lifecycle.onEnable as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(args.mode).toBe('override');
    expect(args.requestedPort).toBe(28475);
  });

  it('setEnabled(true) markErrors when onEnable fails', async () => {
    const lifecycle = fakeLifecycle({
      onEnable: vi.fn(async () => ({ kind: 'error' as const, message: 'port 28475 in use' })),
    });
    const { runtime } = makeRuntime(lifecycle);
    await runtime.setEnabled(true);
    expect(runtime.getSnapshot().status).toEqual({
      kind: 'error',
      message: 'port 28475 in use',
    });
  });

  it('setEnabled(false) calls onDisable and transitions to stopped', async () => {
    const lifecycle = fakeLifecycle();
    const { runtime } = makeRuntime(lifecycle);
    await runtime.setEnabled(true);
    await runtime.setEnabled(false);
    expect(lifecycle.onDisable).toHaveBeenCalledTimes(1);
    expect(runtime.getSnapshot().status.kind).toBe('stopped');
  });

  it('regenerateToken calls onRotateToken and updates status to running', async () => {
    const lifecycle = fakeLifecycle();
    const { runtime } = makeRuntime(lifecycle);
    await runtime.setEnabled(true);
    await runtime.regenerateToken();
    expect(lifecycle.onRotateToken).toHaveBeenCalledTimes(1);
    expect(runtime.getSnapshot().status.kind).toBe('running');
  });
});
