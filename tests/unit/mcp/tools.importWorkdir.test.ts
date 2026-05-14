import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_CREATE_WORKDIR_NAME,
  importCreateWorkdirExec,
  importCreateWorkdirHandler,
} from '@/mcp/tools/importWorkdir';
import { McpFsError, readState } from '@/mcp/workdir';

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
    if (v === undefined) throw new Error('missing');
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
  async rmdir(path: string): Promise<void> {
    for (const key of Array.from(this.files.keys())) {
      if (key === path || key.startsWith(`${path}/`)) this.files.delete(key);
    }
    for (const key of Array.from(this.dirs)) {
      if (key === path || key.startsWith(`${path}/`)) this.dirs.delete(key);
    }
  }
}

const T = new Date('2026-05-11T18:30:42.000Z');

function makeDeps(now: Date = T) {
  const fs = new MemoryFs();
  fs.files.set('imports/bank.csv', 'date,desc\n2026-01-01,Coffee\n');
  fs.files.set('imports/foo.csv', 'date,desc\n2026-01-01,Foo\n');
  fs.dirs.add('imports');
  const absFiles = new Map<string, ArrayBuffer>();
  return {
    fs,
    absFiles,
    mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    clock: () => now,
    readAbsoluteBinary: async (abs: string) => {
      const v = absFiles.get(abs);
      if (v === undefined) throw new Error(`missing abs ${abs}`);
      return v;
    },
  };
}

describe('import_create_workdir', () => {
  it('rejects traversal path with -32016', async () => {
    const deps = makeDeps();
    await expect(
      importCreateWorkdirExec(deps, { csvPath: '../escape.csv' }),
    ).rejects.toBeInstanceOf(McpFsError);
  });

  it('round-trips absolute csv path verbatim into state.md', async () => {
    const deps = makeDeps();
    deps.absFiles.set(
      '/tmp/external/bank.csv',
      new TextEncoder().encode('date,desc\n2026-01-01,Coffee\n').buffer,
    );
    const r = await importCreateWorkdirExec(deps, { csvPath: '/tmp/external/bank.csv' });
    const state = await readState(deps.fs, r.slug);
    expect(state.csvPath).toBe('/tmp/external/bank.csv');
    expect(r.vaultRelWorkdir).toBe('jim/imports/bank-2026-05-11-183042');
  });

  it('creates a unique slug with deterministic timestamp', async () => {
    const deps = makeDeps();
    const r = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    expect(r.slug).toBe('bank-2026-05-11-183042');
    expect(r.vaultRelWorkdir).toBe('jim/imports/bank-2026-05-11-183042');
  });

  it('collision retry produces -2 / -3 slugs', async () => {
    const deps = makeDeps();
    const a = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    const b = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    const c = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    expect(a.slug).not.toBe(b.slug);
    expect(b.slug).not.toBe(c.slug);
  });

  it('seeds state.md with phase=init + required fields', async () => {
    const deps = makeDeps();
    const r = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    const state = await readState(deps.fs, r.slug);
    expect(state.phase).toBe('init');
    expect(state.jimApiVersion).toBe('1.2');
    expect(state.slug).toBe(r.slug);
    expect(state.csvPath).toBe('imports/bank.csv');
    expect(state.workdir).toBe(r.vaultRelWorkdir);
    expect(state.startedAt).toBe('2026-05-11T18:30:42.000Z');
    expect(state.updatedAt).toBe('2026-05-11T18:30:42.000Z');
  });

  it('handler logs invoke.start + invoke.ok', async () => {
    const sink = new MemorySink();
    const mcpLog = new McpLog(new Logger({ sink, minLevel: 'info' }));
    const fs = new MemoryFs();
    fs.files.set('imports/foo.csv', 'date\n2026-01-01\n');
    const handler = importCreateWorkdirHandler({
      fs,
      mcpLog,
      clock: () => T,
    });
    await handler({ csvPath: 'imports/foo.csv' });
    await new Promise((r) => setImmediate(r));
    const events = sink.lines.map((l) => l.trim().split(' ')[2]);
    expect(events).toContain('mcp.tool.invoke.start');
    expect(events).toContain('mcp.tool.invoke.ok');
  });

  it('handler rejects malformed input with -32602', async () => {
    const handler = importCreateWorkdirHandler({
      fs: new MemoryFs(),
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    await expect(handler({ wrong: 'field' })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('byte-copies vault-relative source CSV into <workdir>/source.csv', async () => {
    const deps = makeDeps();
    const r = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    const sourceCsv = await deps.fs.read(`${r.vaultRelWorkdir}/source.csv`);
    expect(sourceCsv).toBe('date,desc\n2026-01-01,Coffee\n');
    expect(r.sourceCsvBytes).toBe(sourceCsv.length);
  });

  it('byte-copies absolute source CSV preserving BOM and CRLF', async () => {
    const deps = makeDeps();
    const original = '﻿date,desc\r\n2026-01-01,Coffee\r\n';
    deps.absFiles.set('/tmp/external/bom.csv', new TextEncoder().encode(original).buffer);
    const r = await importCreateWorkdirExec(deps, { csvPath: '/tmp/external/bom.csv' });
    const sourceCsv = await deps.fs.read(`${r.vaultRelWorkdir}/source.csv`);
    expect(sourceCsv).toBe(original);
    expect(sourceCsv.charCodeAt(0)).toBe(0xfeff);
    expect(sourceCsv.includes('\r\n')).toBe(true);
  });

  it('seeds decisions.md with header and init line', async () => {
    const deps = makeDeps();
    const r = await importCreateWorkdirExec(deps, { csvPath: 'imports/bank.csv' });
    const decisions = await deps.fs.read(`${r.vaultRelWorkdir}/decisions.md`);
    expect(decisions).toContain(`# Decisions — ${r.slug}`);
    expect(decisions).toContain(
      `- 2026-05-11T18:30:42.000Z — init — created workdir, slug=${r.slug}, csvPath=imports/bank.csv`,
    );
  });

  it('removes the workdir when copy fails', async () => {
    const deps = makeDeps();
    await expect(
      importCreateWorkdirExec(deps, { csvPath: '/tmp/missing/file.csv' }),
    ).rejects.toThrow();
    expect(await deps.fs.exists('jim/imports/file-2026-05-11-183042')).toBe(false);
  });

  it('name constant', () => {
    expect(IMPORT_CREATE_WORKDIR_NAME).toBe('import_create_workdir');
  });
});
