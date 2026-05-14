import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_WRITE_CLASSIFICATIONS_NAME,
  importWriteClassificationsExec,
  importWriteClassificationsHandler,
} from '@/mcp/tools/importClassifications';
import { createWorkdir, readState } from '@/mcp/workdir';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryFs implements FileAdapterLike {
  files = new Map<string, string>();
  dirs = new Set<string>();
  events: string[] = [];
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
    this.events.push(`write:${path}`);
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
    this.events.push(`rename:${from}->${to}`);
  }
  async stat(path: string): Promise<{ size: number } | null> {
    this.events.push(`stat:${path}`);
    const v = this.files.get(path);
    return v === undefined ? null : { size: v.length };
  }
}

const T0 = new Date('2026-05-11T18:30:42.000Z');

async function bootstrap(existing: readonly string[] = ['Food', 'Salary']) {
  const fs = new MemoryFs();
  const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
  const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T0 });
  return {
    fs,
    mcpLog,
    slug: r.slug,
    workdir: r.vaultRelWorkdir,
    categoriesExisting: async () => existing,
  };
}

describe('import_write_classifications', () => {
  it('accepts items in allowedCategories ∪ categories_existing(); writes file + bumps state', async () => {
    const env = await bootstrap();
    const T1 = new Date('2026-05-11T19:00:00.000Z');
    const res = await importWriteClassificationsExec(
      { ...env, clock: () => T1 },
      {
        slug: env.slug,
        items: [
          { rowIndex: 0, category: 'Food' },
          { rowIndex: 1, category: 'Bonus', confidence: 0.9 },
        ],
        allowedCategories: ['Bonus'],
      },
    );
    expect(res).toEqual({ ok: true, written: 2, totalRecorded: 2 });
    const raw = await env.fs.read(`${env.workdir}/classifications.jsonl`);
    const lines = raw.trim().split('\n');
    expect(lines).toHaveLength(2);
    const state = await readState(env.fs, env.slug);
    expect(state.phase).toBe('classify');
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain('— classify — batch +2, totalRecorded=2');
  });

  it('appends a failed decisions line on unknown-category', async () => {
    const env = await bootstrap();
    await expect(
      importWriteClassificationsExec(env, {
        slug: env.slug,
        items: [{ rowIndex: 0, category: 'Mystery' }],
      }),
    ).rejects.toMatchObject({ rpcError: { code: -32017 } });
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain('— classify — failed: -32017 unknown-category');
  });

  it('rejects whole batch on unknown category with -32017 + offending rows', async () => {
    const env = await bootstrap();
    await expect(
      importWriteClassificationsExec(env, {
        slug: env.slug,
        items: [
          { rowIndex: 0, category: 'Food' },
          { rowIndex: 1, category: 'Mystery' },
          { rowIndex: 2, category: 'Magic' },
        ],
      }),
    ).rejects.toMatchObject({
      rpcError: {
        code: -32017,
        data: {
          details: {
            rows: [
              { rowIndex: 1, category: 'Mystery' },
              { rowIndex: 2, category: 'Magic' },
            ],
          },
        },
      },
    });
    expect(env.fs.files.has(`${env.workdir}/classifications.jsonl`)).toBe(false);
  });

  it('upsert by rowIndex: second batch overrides earlier value', async () => {
    const env = await bootstrap();
    await importWriteClassificationsExec(env, {
      slug: env.slug,
      items: [{ rowIndex: 0, category: 'Food' }],
    });
    await importWriteClassificationsExec(env, {
      slug: env.slug,
      items: [{ rowIndex: 0, category: 'Salary' }],
    });
    const raw = await env.fs.read(`${env.workdir}/classifications.jsonl`);
    const parsed = raw
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].category).toBe('Salary');
  });

  it('written reports deduped count, totalRecorded is merged size', async () => {
    const env = await bootstrap();
    const res = await importWriteClassificationsExec(env, {
      slug: env.slug,
      items: [
        { rowIndex: 0, category: 'Food' },
        { rowIndex: 0, category: 'Food' },
        { rowIndex: 1, category: 'Salary' },
      ],
    });
    expect(res.written).toBe(2);
    expect(res.totalRecorded).toBe(2);
  });

  it('durable order: write(temp) → rename → stat (durability checkpoint)', async () => {
    const env = await bootstrap();
    env.fs.events.length = 0;
    await importWriteClassificationsExec(env, {
      slug: env.slug,
      items: [{ rowIndex: 0, category: 'Food' }],
    });
    const order = env.fs.events.filter(
      (e) => e.includes('classifications.jsonl') || e.includes('stat'),
    );
    const tempWrite = order.findIndex(
      (e) => e.includes('classifications.jsonl.tmp') && e.startsWith('write:'),
    );
    const rename = order.findIndex((e) => e.startsWith('rename:'));
    expect(tempWrite).toBeGreaterThanOrEqual(0);
    expect(rename).toBeGreaterThan(tempWrite);
  });

  it('missing workdir → -32012', async () => {
    const env = await bootstrap();
    await expect(
      importWriteClassificationsExec(env, {
        slug: 'nope',
        items: [{ rowIndex: 0, category: 'Food' }],
      }),
    ).rejects.toMatchObject({ rpcError: { code: -32012 } });
  });

  it('invalid Classification shape → -32602 via top-level parse', async () => {
    const env = await bootstrap();
    const handler = importWriteClassificationsHandler(env);
    await expect(
      handler({ slug: env.slug, items: [{ rowIndex: -1, category: 'Food' }] }),
    ).rejects.toMatchObject({ rpcError: { code: -32602 } });
  });

  it('empty items array → ok with written 0, totalRecorded existing', async () => {
    const env = await bootstrap();
    await importWriteClassificationsExec(env, {
      slug: env.slug,
      items: [{ rowIndex: 0, category: 'Food' }],
    });
    const res = await importWriteClassificationsExec(env, {
      slug: env.slug,
      items: [],
    });
    expect(res).toEqual({ ok: true, written: 0, totalRecorded: 1 });
  });

  it('name constant', () => {
    expect(IMPORT_WRITE_CLASSIFICATIONS_NAME).toBe('import_write_classifications');
  });
});
