import { describe, expect, it } from 'vitest';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  VAULT_INFO_NAME,
  buildVaultInfo,
  vaultInfoConfig,
  vaultInfoHandler,
} from '@/mcp/tools/vaultInfo';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

describe('vault_info tool', () => {
  it('builds the expected payload from deps', () => {
    const r = buildVaultInfo({
      vaultName: () => 'My Vault',
      vaultPath: () => '/home/user/vault',
      jimVersion: () => '0.1.0',
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    expect(r).toEqual({
      vaultName: 'My Vault',
      vaultPath: '/home/user/vault',
      jimVersion: '0.1.0',
      apiVersion: '1.2',
    });
  });

  it('tool _meta.since === current api version', () => {
    const cfg = vaultInfoConfig();
    const meta = cfg._meta as { since: string };
    expect(meta.since).toBe('1.2');
  });

  it('tool name is "vault_info"', () => {
    expect(VAULT_INFO_NAME).toBe('vault_info');
  });

  it('handler emits invoke.start + invoke.ok via McpLog and returns structured content', async () => {
    const sink = new MemorySink();
    const logger = new Logger({ sink, minLevel: 'info' });
    const mcpLog = new McpLog(logger);
    const handler = vaultInfoHandler({
      mcpLog,
      vaultName: () => 'Sample',
      vaultPath: () => '/v',
      jimVersion: () => '9.9.9',
    });
    const out = (await handler()) as {
      content: Array<{ type: string; text: string }>;
      structuredContent: { vaultName: string; apiVersion: string };
    };
    expect(out.structuredContent.vaultName).toBe('Sample');
    expect(out.structuredContent.apiVersion).toBe('1.2');
    expect(JSON.parse(out.content[0]!.text).vaultPath).toBe('/v');
    await new Promise((r) => setImmediate(r));
    const events = sink.lines.map((l) => l.trim().split(' ')[2]);
    expect(events).toContain('mcp.tool.invoke.start');
    expect(events).toContain('mcp.tool.invoke.ok');
  });
});
