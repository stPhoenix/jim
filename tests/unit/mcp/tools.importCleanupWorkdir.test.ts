import { describe, expect, it } from 'vitest';
import type { FileAdapterLike, FileAdapterListing } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_CLEANUP_WORKDIR_NAME,
  importCleanupWorkdirConfig,
  importCleanupWorkdirExec,
  importCleanupWorkdirHandler,
} from '@/mcp/tools/importCleanupWorkdir';
import { createWorkdir, workdirVaultRel, writeState, writeStructured } from '@/mcp/workdir';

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
    this.dirs.delete(path);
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
  async list(dir: string): Promise<FileAdapterListing> {
    const prefix = dir.endsWith('/') ? dir : `${dir}/`;
    const files: string[] = [];
    const folders = new Set<string>();
    for (const f of this.files.keys()) {
      if (!f.startsWith(prefix)) continue;
      const rest = f.slice(prefix.length);
      if (rest.includes('/')) {
        folders.add(prefix + rest.split('/')[0]);
      } else {
        files.push(f);
      }
    }
    for (const d of this.dirs) {
      if (d === dir) continue;
      if (!d.startsWith(prefix)) continue;
      const rest = d.slice(prefix.length);
      if (!rest.includes('/')) folders.add(d);
    }
    return { files, folders: Array.from(folders) };
  }
  async rmdir(dir: string, recursive: boolean): Promise<void> {
    if (!recursive) {
      this.dirs.delete(dir);
      return;
    }
    const prefix = dir.endsWith('/') ? dir : `${dir}/`;
    for (const f of Array.from(this.files.keys())) {
      if (f.startsWith(prefix)) this.files.delete(f);
    }
    for (const d of Array.from(this.dirs)) {
      if (d === dir || d.startsWith(prefix)) this.dirs.delete(d);
    }
  }
}

const T = new Date('2026-05-11T18:30:42.000Z');

function deps(fs: MemoryFs) {
  return {
    fs,
    mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
  };
}

describe('import_cleanup_workdir', () => {
  it('removes workdir + all contents when phase=done', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await writeStructured({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      filename: 'profile.json',
      data: { v: 1 },
    });
    await writeStructured({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      filename: 'mapping.json',
      data: { foo: 'bar' },
    });
    await writeState(fs, r.slug, { phase: 'done' }, T);
    const result = await importCleanupWorkdirExec(deps(fs), { slug: r.slug });
    expect(result.slug).toBe(r.slug);
    expect(result.removedPath).toBe(r.vaultRelWorkdir);
    expect(result.removedFiles).toBeGreaterThanOrEqual(3);
    expect(await fs.exists(r.vaultRelWorkdir)).toBe(false);
    expect(await fs.exists(`${r.vaultRelWorkdir}/profile.json`)).toBe(false);
    expect(await fs.exists(`${r.vaultRelWorkdir}/state.md`)).toBe(false);
  });

  it('refuses with -32013 when phase is not done', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await writeState(fs, r.slug, { phase: 'review' }, T);
    await expect(importCleanupWorkdirExec(deps(fs), { slug: r.slug })).rejects.toMatchObject({
      rpcError: { code: -32013, data: { reason: 'phase-mismatch' } },
    });
    expect(await fs.exists(r.vaultRelWorkdir)).toBe(true);
  });

  it('returns -32012 when workdir does not exist', async () => {
    const fs = new MemoryFs();
    await expect(
      importCleanupWorkdirExec(deps(fs), { slug: 'never-existed' }),
    ).rejects.toMatchObject({
      rpcError: { code: -32012, data: { reason: 'workdir-missing' } },
    });
  });

  it('handler rejects malformed input with -32602', async () => {
    const handler = importCleanupWorkdirHandler({
      fs: new MemoryFs(),
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    await expect(handler({ wrong: 'shape' })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('requireConfirmation + destructiveHint annotations present', () => {
    const cfg = importCleanupWorkdirConfig();
    const annotations = cfg.annotations as {
      requireConfirmation?: boolean;
      destructiveHint?: boolean;
    };
    expect(annotations.requireConfirmation).toBe(true);
    expect(annotations.destructiveHint).toBe(true);
  });

  it('name constant', () => {
    expect(IMPORT_CLEANUP_WORKDIR_NAME).toBe('import_cleanup_workdir');
    expect(workdirVaultRel('x')).toBe('jim/imports/x');
  });
});
