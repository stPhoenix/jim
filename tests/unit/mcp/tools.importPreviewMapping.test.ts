import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_PREVIEW_MAPPING_NAME,
  importPreviewMappingExec,
  type ImportPreviewMappingDeps,
} from '@/mcp/tools/importPreviewMapping';
import { createWorkdir, writeState, writeStructured } from '@/mcp/workdir';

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

const T0 = new Date('2026-05-13T00:00:00.000Z');

const SAMPLE_CSV = [
  'date,description,amount,currency,account,category',
  '2026-01-01,Coffee,-4.50,EUR,Card,Cafe',
  '2026-01-02,Salary,2500.00,EUR,Bank,Salary',
  '2026-01-03,Groceries,-55.20,EUR,Card,Food',
  '2026-01-04,Coffee,-4.50,EUR,Card,Cafe',
  '2026-01-05,Rent,-1200.00,EUR,Bank,Housing',
  '2026-01-06,Coffee,-4.50,EUR,Card,Cafe',
].join('\n');

const VALID_MAPPING = {
  csvFields: {
    date: 'date',
    description: 'description',
    amount: 'amount',
    currency: 'currency',
    account: 'account',
    category: 'category',
  },
  dateFormat: 'yyyy-MM-dd',
  amountSign: 'as-is' as const,
};

async function bootstrap(overrides?: {
  csv?: string;
  mapping?: unknown;
  phase?: 'init' | 'inspect' | 'map' | 'classify' | 'dryrun' | 'review' | 'commit' | 'done';
}): Promise<{ deps: ImportPreviewMappingDeps; slug: string; fs: MemoryFs }> {
  const fs = new MemoryFs();
  const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
  const r = await createWorkdir({ fs, csvPath: 'imports/sample.csv', now: T0 });
  fs.files.set(`${r.vaultRelWorkdir}/source.csv`, overrides?.csv ?? SAMPLE_CSV);
  await writeStructured({
    fs,
    workdirVaultRel: r.vaultRelWorkdir,
    filename: 'mapping.json',
    data: overrides?.mapping ?? VALID_MAPPING,
  });
  await writeState(fs, r.slug, { phase: overrides?.phase ?? 'map' }, T0);
  const deps: ImportPreviewMappingDeps = { fs, mcpLog };
  return { deps, slug: r.slug, fs };
}

describe('import_preview_mapping', () => {
  it('returns first 5 mapped rows with no errors on a valid mapping', async () => {
    const env = await bootstrap();
    const report = await importPreviewMappingExec(env.deps, { slug: env.slug });
    expect(report.totalSourceRows).toBe(6);
    expect(report.previewLimit).toBe(5);
    expect(report.preview).toHaveLength(5);
    expect(report.summary).toEqual({ valid: 5, invalid: 0 });
    const first = report.preview[0]!;
    expect(first.mapped).toMatchObject({
      date: '2026-01-01',
      amount: '-4.50',
      currency: 'EUR',
      account: 'Card',
      description: 'Coffee',
    });
    expect(first.fieldErrors).toEqual([]);
  });

  it('honors the limit argument up to 20', async () => {
    const env = await bootstrap();
    const report = await importPreviewMappingExec(env.deps, { slug: env.slug, limit: 2 });
    expect(report.previewLimit).toBe(2);
    expect(report.preview).toHaveLength(2);
  });

  it('clamps limit > available rows to row count', async () => {
    const env = await bootstrap();
    const report = await importPreviewMappingExec(env.deps, { slug: env.slug, limit: 20 });
    expect(report.previewLimit).toBe(20);
    expect(report.preview).toHaveLength(6);
  });

  it('flags fieldErrors when the mapping points the date column at a non-date header', async () => {
    const env = await bootstrap({
      mapping: {
        ...VALID_MAPPING,
        csvFields: { ...VALID_MAPPING.csvFields, date: 'description' },
      },
    });
    const report = await importPreviewMappingExec(env.deps, { slug: env.slug });
    expect(report.summary.invalid).toBe(5);
    const errors = report.preview[0]!.fieldErrors.map((e) => e.field);
    expect(errors).toContain('date');
  });

  it('flags fieldErrors when amount column is missing values', async () => {
    const env = await bootstrap({
      csv: [
        'date,description,amount,currency,account,category',
        '2026-01-01,Coffee,,EUR,Card,Cafe',
      ].join('\n'),
    });
    const report = await importPreviewMappingExec(env.deps, { slug: env.slug });
    expect(report.summary.invalid).toBe(1);
    const fields = report.preview[0]!.fieldErrors.map((e) => e.field);
    expect(fields).toContain('amount');
  });

  it('rejects with -32013 when phase is before map', async () => {
    const env = await bootstrap({ phase: 'inspect' });
    await expect(importPreviewMappingExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32013 },
    });
  });

  it('rejects with -32013 when phase is commit', async () => {
    const env = await bootstrap({ phase: 'commit' });
    await expect(importPreviewMappingExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32013 },
    });
  });

  it('rejects with -32012 when workdir is missing', async () => {
    const env = await bootstrap();
    await expect(
      importPreviewMappingExec(env.deps, { slug: 'no-such-slug' }),
    ).rejects.toMatchObject({ rpcError: { code: -32012 } });
  });

  it('exposes a stable tool name constant', () => {
    expect(IMPORT_PREVIEW_MAPPING_NAME).toBe('import_preview_mapping');
  });
});
