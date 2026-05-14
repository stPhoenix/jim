import { describe, expect, it } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_CREATE_WORKDIR_NAME,
  importCreateWorkdirConfig,
  importCreateWorkdirHandler,
} from '@/mcp/tools/importWorkdir';
import { CSV_INSPECT_NAME, csvInspectConfig } from '@/mcp/tools/csvInspect';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryFs implements FileAdapterLike {
  files = new Map<string, string>();
  dirs = new Set<string>();
  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }
  async read(path: string): Promise<string> {
    const v = this.files.get(path);
    if (v === undefined) throw new Error(`missing ${path}`);
    return v;
  }
  async write(path: string, data: string): Promise<void> {
    this.files.set(path, data);
  }
  async append(path: string, data: string): Promise<void> {
    this.files.set(path, (this.files.get(path) ?? '') + data);
  }
  async remove(path: string): Promise<void> {
    this.files.delete(path);
  }
  async rename(from: string, to: string): Promise<void> {
    const v = this.files.get(from);
    if (v === undefined) throw new Error(`missing ${from}`);
    this.files.delete(from);
    this.files.set(to, v);
  }
  async stat(path: string): Promise<{ size: number } | null> {
    const v = this.files.get(path);
    return v === undefined ? null : { size: v.length };
  }
  async readBinary(path: string): Promise<ArrayBuffer> {
    const v = this.files.get(path);
    if (v === undefined) throw new Error(`missing ${path}`);
    return new TextEncoder().encode(v).buffer;
  }
  async writeBinary(path: string, data: ArrayBuffer): Promise<void> {
    this.files.set(path, new TextDecoder('utf-8', { ignoreBOM: true }).decode(data));
  }
}

async function bootPair() {
  const fs = new MemoryFs();
  const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
  const server = new McpServer({ name: 'jim-test', version: '0.0.0' });
  type ToolRegister = (name: string, config: unknown, handler: unknown) => void;
  const register = server.registerTool.bind(server) as unknown as ToolRegister;
  register(
    IMPORT_CREATE_WORKDIR_NAME,
    importCreateWorkdirConfig(),
    importCreateWorkdirHandler({ fs, mcpLog, clock: () => new Date('2026-05-12T00:00:00Z') }),
  );
  // Register csv_inspect for tools/list shape assertion only — handler is never invoked here.
  register(CSV_INSPECT_NAME, csvInspectConfig(), async () => ({ content: [] }));

  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'jim-test-client', version: '0.0.0' });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { fs, client };
}

describe('MCP SDK end-to-end (catches missing inputSchema regression)', () => {
  it('tools/list publishes a non-empty inputSchema for parameterized tools', async () => {
    const { client } = await bootPair();
    const result = await client.listTools();
    const csvInspect = result.tools.find((t) => t.name === CSV_INSPECT_NAME);
    expect(csvInspect, 'csv_inspect should be advertised').toBeDefined();
    const props = (csvInspect!.inputSchema as { properties?: Record<string, unknown> }).properties;
    expect(props).toBeDefined();
    expect(props).toHaveProperty('csvPath');

    const create = result.tools.find((t) => t.name === IMPORT_CREATE_WORKDIR_NAME);
    expect(create).toBeDefined();
    const createProps = (create!.inputSchema as { properties?: Record<string, unknown> })
      .properties;
    expect(createProps).toBeDefined();
    expect(createProps).toHaveProperty('csvPath');
  });

  it('tools/call delivers arguments to the handler (bug 1 regression)', async () => {
    const { fs, client } = await bootPair();
    fs.files.set('imports/bank.csv', 'date,desc\n2026-01-01,Coffee\n');
    const result = await client.callTool({
      name: IMPORT_CREATE_WORKDIR_NAME,
      arguments: { csvPath: 'imports/bank.csv' },
    });
    expect(result.isError).not.toBe(true);
    const structured = result.structuredContent as { slug?: string; absWorkdir?: string };
    expect(structured.slug).toMatch(/^bank/);
    expect(structured.absWorkdir).toContain('jim/imports/');
  });
});
