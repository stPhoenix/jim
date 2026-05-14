import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import { IMPORT_PHASES, PHASE_TO_INSTRUCTIONS_SLICE, type ImportPhase } from '@/mcp/schemas';
import {
  IMPORT_GET_STATE_NAME,
  importGetStateExec,
  importGetStateHandler,
} from '@/mcp/tools/importState';
import { createWorkdir, workdirVaultRel, writeState } from '@/mcp/workdir';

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
}

const T = new Date('2026-05-11T18:30:42.000Z');

describe('import_get_state', () => {
  it('returns parsed ImportState for an existing workdir', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const state = await importGetStateExec({ fs, mcpLog }, { slug: r.slug });
    expect(state.slug).toBe(r.slug);
    expect(state.phase).toBe('init');
    expect(state.jimApiVersion).toBe('1.2');
    expect(state.csvPath).toBe('imports/bank.csv');
    expect(state.recommendedSlice).toBe('import_phase_init');
  });

  it.each(IMPORT_PHASES)(
    'recommendedSlice for phase=%s matches PHASE_TO_INSTRUCTIONS_SLICE',
    async (phase: ImportPhase) => {
      const fs = new MemoryFs();
      const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
      const r = await createWorkdir({ fs, csvPath: 'imports/x.csv', now: T });
      if (phase !== 'init') {
        await writeState(fs, r.slug, { phase, note: 'test' }, T);
      }
      const state = await importGetStateExec({ fs, mcpLog }, { slug: r.slug });
      expect(state.phase).toBe(phase);
      expect(state.recommendedSlice).toBe(PHASE_TO_INSTRUCTIONS_SLICE[phase]);
    },
  );

  it('missing workdir → -32012', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    await expect(
      importGetStateExec({ fs, mcpLog }, { slug: 'does-not-exist' }),
    ).rejects.toMatchObject({ rpcError: { code: -32012 } });
  });

  it('malformed state.md → -32602 invalid-input', async () => {
    const fs = new MemoryFs();
    const slug = 'broken-20260511';
    await fs.mkdir(workdirVaultRel(slug));
    await fs.write(`${workdirVaultRel(slug)}/state.md`, '# nothing here\n');
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    await expect(importGetStateExec({ fs, mcpLog }, { slug })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('handler rejects malformed input with -32602', async () => {
    const handler = importGetStateHandler({
      fs: new MemoryFs(),
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    await expect(handler({ wrong: 'shape' })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('read does not mutate the workdir', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const before = new Map(fs.files);
    await importGetStateExec({ fs, mcpLog }, { slug: r.slug });
    expect(fs.files).toEqual(before);
  });

  it('name constant', () => {
    expect(IMPORT_GET_STATE_NAME).toBe('import_get_state');
  });
});
