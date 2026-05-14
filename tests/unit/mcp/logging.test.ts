import { McpError } from '@modelcontextprotocol/sdk/types.js';
import { describe, expect, it } from 'vitest';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { JIM_MCP_API_VERSION, McpLog, isMcpRpcError, toolMeta, withMcpLog } from '@/mcp/logging';
import { csvParseFailed, mappingInvalid } from '@/mcp/errors';
import { McpFsError } from '@/mcp/workdir';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

function makeLog(min: 'debug' | 'info' = 'info') {
  const sink = new MemorySink();
  const logger = new Logger({ sink, minLevel: min });
  const log = new McpLog(logger);
  return { sink, logger, log };
}

describe('mcp.logging API surface', () => {
  it('JIM_MCP_API_VERSION is "1.2"', () => {
    expect(JIM_MCP_API_VERSION).toBe('1.2');
  });

  it('toolMeta returns _meta shape', () => {
    expect(toolMeta({ since: '1.0' })).toEqual({ since: '1.0' });
    expect(toolMeta({ since: '1.0', deprecatedSince: '1.2' })).toEqual({
      since: '1.0',
      deprecatedSince: '1.2',
    });
    const meta = toolMeta({ since: '1.0' });
    expect(Object.prototype.hasOwnProperty.call(meta, 'deprecatedSince')).toBe(false);
  });
});

describe('mcp.logging typed emitters', () => {
  it('emits canonical events for each FR-20 entry', async () => {
    const { sink, log } = makeLog();
    log.serverStart({ port: 28475 });
    log.serverStop();
    log.authFail({ remote: '127.0.0.1' });
    log.toolInvokeStart({ tool: 'vault_info' });
    log.toolInvokeOk({ tool: 'vault_info', durationMs: 7 });
    log.toolInvokeError({
      tool: 'vault_info',
      code: -32011,
      reason: 'mapping-invalid',
      durationMs: 12,
    });
    log.importCommit({
      slug: 'sample-20260511',
      inserted: 17,
      skipped: 1,
      failed: 0,
      durationMs: 250,
    });
    await new Promise((r) => setImmediate(r));
    const events = sink.lines.map((l) => l.trim().split(' ')[2]);
    expect(events).toEqual([
      'mcp.server.start',
      'mcp.server.stop',
      'mcp.auth.fail',
      'mcp.tool.invoke.start',
      'mcp.tool.invoke.ok',
      'mcp.tool.invoke.error',
      'mcp.import.commit',
    ]);
  });

  it('scrubs sensitive keys (token / csvRow) before passing to logger', async () => {
    const { sink, log } = makeLog('info');
    (log.toolInvokeStart as unknown as (p: Record<string, unknown>) => void)({
      tool: 'csv_inspect',
      token: 'secret',
      csvRow: { date: '2026-05-11' },
    });
    await new Promise((r) => setImmediate(r));
    expect(sink.lines[0]).not.toContain('secret');
    expect(sink.lines[0]).not.toContain('csvRow');
  });
});

describe('withMcpLog', () => {
  it('records durationMs via injected clock', async () => {
    const { sink, log } = makeLog();
    let now = 1000;
    const clock = () => now;
    const result = await withMcpLog(
      log,
      'vault_info',
      async () => {
        now = 1057;
        return 'ok';
      },
      { clock },
    );
    expect(result).toBe('ok');
    const okLine = sink.lines.find((l) => l.includes('mcp.tool.invoke.ok'));
    expect(okLine).toContain('"durationMs":57');
  });

  it('emits invoke.error with code+reason+hint from MCP envelope and rethrows as SDK McpError', async () => {
    const { sink, log } = makeLog();
    const err = mappingInvalid({ hint: 'check field date' });
    let now = 0;
    let caught: unknown = null;
    try {
      await withMcpLog(
        log,
        'import_write_mapping',
        async () => {
          now = 12;
          throw err;
        },
        { clock: () => now, slug: 'sample-20260511' },
      );
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(McpError);
    expect((caught as McpError).code).toBe(-32011);
    expect((caught as McpError).message).toContain('mapping-invalid');
    expect((caught as McpError).data).toEqual({
      reason: 'mapping-invalid',
      hint: 'check field date',
    });
    const errLine = sink.lines.find((l) => l.includes('mcp.tool.invoke.error'));
    expect(errLine).toContain('"code":-32011');
    expect(errLine).toContain('"reason":"mapping-invalid"');
    expect(errLine).toContain('"hint":"check field date"');
    expect(errLine).toContain('"slug":"sample-20260511"');
  });

  it('unwraps McpFsError.rpcError when logging and rethrowing', async () => {
    const { sink, log } = makeLog();
    const inner = csvParseFailed({ hint: 'too many fields row 5', details: { row: 5 } });
    let caught: unknown = null;
    try {
      await withMcpLog(log, 'import_dry_run', async () => {
        throw new McpFsError(inner);
      });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(McpError);
    expect((caught as McpError).code).toBe(-32010);
    expect((caught as McpError).data).toMatchObject({
      reason: 'csv-parse-failed',
      hint: 'too many fields row 5',
    });
    const errLine = sink.lines.find((l) => l.includes('mcp.tool.invoke.error'));
    expect(errLine).toContain('"code":-32010');
    expect(errLine).toContain('"reason":"csv-parse-failed"');
    expect(errLine).toContain('"hint":"too many fields row 5"');
  });

  it('falls back to -32603 internal-error for non-MCP errors', async () => {
    const { sink, log } = makeLog();
    await expect(
      withMcpLog(log, 'csv_inspect', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    const errLine = sink.lines.find((l) => l.includes('mcp.tool.invoke.error'));
    expect(errLine).toContain('"code":-32603');
    expect(errLine).toContain('"reason":"internal-error"');
  });

  it('passes slug through to start/ok/error events', async () => {
    const { sink, log } = makeLog();
    await withMcpLog(log, 'import_dry_run', async () => 'ok', { slug: 'foo-20260511' });
    const lines = sink.lines.join('\n');
    expect(lines).toContain('"slug":"foo-20260511"');
  });
});

describe('isMcpRpcError', () => {
  it('detects the envelope', () => {
    expect(isMcpRpcError(mappingInvalid())).toBe(true);
    expect(isMcpRpcError(new Error('x'))).toBe(false);
    expect(isMcpRpcError({ code: 1 })).toBe(false);
    expect(isMcpRpcError(null)).toBe(false);
  });
});

describe('redaction NFR-10', () => {
  it('never emits token at any level (info / warn / error)', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, minLevel: 'debug' });
    const log = new McpLog(logger);
    const t = '550e8400-e29b-41d4-a716-446655440000';
    log.toolInvokeStart({ tool: 'x' } as never);
    (log.toolInvokeStart as unknown as (p: Record<string, unknown>) => void)({
      tool: 'leak',
      token: t,
    });
    log.authFail({ remote: '127.0.0.1' });
    await new Promise((r) => setImmediate(r));
    for (const line of sink.lines) expect(line).not.toContain(t);
  });
});
