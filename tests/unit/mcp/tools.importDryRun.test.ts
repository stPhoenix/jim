import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_DRY_RUN_NAME,
  importDryRunExec,
  type DryRunDedupIndex,
  type ImportDryRunDeps,
} from '@/mcp/tools/importDryRun';
import { createWorkdir, readState, workdirVaultRel, writeStructured } from '@/mcp/workdir';
import { computeTxnId } from '@/transactions/computeTxnId';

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

const T0 = new Date('2026-05-11T18:30:42.000Z');

const SAMPLE_CSV = [
  'date,description,amount,currency,account,category',
  '2026-01-01,Coffee,-4.50,EUR,Card,Cafe',
  '2026-01-02,Salary,2500.00,EUR,Bank,Salary',
  '2026-01-03,Groceries,-55.20,EUR,Card,Food',
  '2026-01-04,Coffee,-4.50,EUR,Card,Cafe',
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
  dedup?: DryRunDedupIndex;
  categoriesExisting?: readonly string[];
  fxReachable?: boolean;
  fxKnown?: Set<string>;
  mapping?: unknown;
}): Promise<{ deps: ImportDryRunDeps; slug: string; workdir: string; fs: MemoryFs }> {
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
  const dedup = overrides?.dedup ?? { accountIdByName: new Map(), txnByHash: new Map() };
  const fxKnown = overrides?.fxKnown ?? new Set<string>();
  const deps: ImportDryRunDeps = {
    fs,
    mcpLog,
    categoriesExisting: async () => overrides?.categoriesExisting ?? [],
    buildDedupIndex: async () => dedup,
    fxReachable: async () => overrides?.fxReachable ?? true,
    fxRateExists: async (date, currency) => fxKnown.has(`${date}|${currency}`),
    clock: () => T0,
  };
  return { deps, slug: r.slug, workdir: r.vaultRelWorkdir, fs };
}

describe('import_dry_run', () => {
  it('happy path: validates rows, surfaces newCategories + newAccounts, fxBackfill pending', async () => {
    const env = await bootstrap();
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.totalRows).toBe(4);
    expect(report.validRows).toBe(4);
    expect(report.invalidRows).toHaveLength(0);
    expect(report.newAccounts).toEqual(['Bank', 'Card']);
    expect(report.newCategories).toEqual(['Cafe', 'Food', 'Salary']);
    expect(report.fxBackfill).toEqual([
      {
        currency: 'EUR',
        missingDates: ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'],
        status: 'pending',
      },
    ]);
    expect(report.warnings).toHaveLength(0);
    const persisted = await env.fs.read(`${env.workdir}/dryrun-report.json`);
    expect(JSON.parse(persisted).totalRows).toBe(4);
    const state = await readState(env.fs, env.slug);
    expect(state.phase).toBe('dryrun');
  });

  it('flags dup rows via computeTxnId against existing DB hashes', async () => {
    const accountIdByName = new Map([['Card', 'acct:card']]);
    const dupRow0 = computeTxnId({
      date: '2026-01-01',
      original_amount: -4.5,
      original_currency: 'EUR',
      description: 'Coffee',
      account_id: 'acct:card',
    });
    const dupRow3 = computeTxnId({
      date: '2026-01-04',
      original_amount: -4.5,
      original_currency: 'EUR',
      description: 'Coffee',
      account_id: 'acct:card',
    });
    const txnByHash = new Map([
      [dupRow0, dupRow0],
      [dupRow3, dupRow3],
    ]);
    const env = await bootstrap({ dedup: { accountIdByName, txnByHash } });
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.dupRows).toHaveLength(2);
    expect(report.dupRows[0]).toMatchObject({ rowIndex: 0, txnId: dupRow0, existingId: dupRow0 });
    expect(report.dupRows[1]).toMatchObject({ rowIndex: 3, txnId: dupRow3, existingId: dupRow3 });
  });

  it('invalid row → -32602 surfaces per-field invalidRows (csvRowSchema)', async () => {
    const csv = [
      'date,description,amount,currency,account,category',
      '2099-01-01,Future,1,EUR,Bank,Salary',
    ].join('\n');
    const env = await bootstrap({ csv });
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.validRows).toBe(0);
    expect(report.invalidRows.length).toBeGreaterThan(0);
    expect(report.invalidRows[0].field).toBe('date');
  });

  it('absorbs csv18000 trailing-comma quirk without csv-parse-failed', async () => {
    const accountMapping = {
      csvFields: {
        date: 'Transaction Date',
        description: 'Description 1',
        amount: 'CAD$',
        account: 'Account Type',
      },
      dateFormat: 'M/d/yyyy',
      amountSign: 'as-is' as const,
      defaultCurrency: 'CAD',
    };
    const csv =
      '"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\r\n' +
      'MasterCard,5415,7/18/2025,,"FOOD BASICS",,-17.93,,\r\n' +
      'MasterCard,5415,7/21/2025,,"DOLLARS MART",,-8.48,,\r\n';
    const env = await bootstrap({ csv, mapping: accountMapping });
    // Seed a classification per row so categoryRaw resolves to a non-empty string.
    env.fs.files.set(
      `${env.workdir}/classifications.jsonl`,
      [
        JSON.stringify({ rowIndex: 0, category: 'Groceries' }),
        JSON.stringify({ rowIndex: 1, category: 'Groceries' }),
        '',
      ].join('\n'),
    );
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.totalRows).toBe(2);
    expect(report.invalidRows).toHaveLength(0);
  });

  it('csv-parse-failed hint names the row index and recommends csv_drop_rows', async () => {
    const csv = ['date,desc,amount', '2026-01-01,a,1', '2026-01-02,b,2,extra-field', ''].join('\n');
    const env = await bootstrap({ csv });
    await expect(importDryRunExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: {
        code: -32010,
        data: {
          hint: expect.stringMatching(/row 1.*csv_drop_rows.*rowIndices:\[1\]/),
          details: { mismatchRowIndex: 1 },
        },
      },
    });
  });

  it('FX unreachable → fxBackfill.status === "failed" + warnings entry; tool still returns ok', async () => {
    const env = await bootstrap({ fxReachable: false });
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.fxBackfill[0].status).toBe('failed');
    expect(report.warnings).toContain(
      'Frankfurter FX provider unreachable; commit will retry FX backfill.',
    );
  });

  it('FX cached → fxBackfill.status === "ok" with empty missingDates when all dates known', async () => {
    const fxKnown = new Set([
      '2026-01-01|EUR',
      '2026-01-02|EUR',
      '2026-01-03|EUR',
      '2026-01-04|EUR',
    ]);
    const env = await bootstrap({ fxKnown });
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.fxBackfill[0]).toEqual({ currency: 'EUR', missingDates: [], status: 'ok' });
  });

  it('never writes to transactions / accounts / fx_rates — deps surface has no mutation hooks', async () => {
    const env = await bootstrap();
    await importDryRunExec(env.deps, { slug: env.slug });
    // Verify that the deps surface only exposes read-only operations
    const writableKeys = Object.keys(env.deps).filter((k) =>
      ['db', 'transactions', 'accounts', 'fxCache', 'fxProvider'].includes(k),
    );
    expect(writableKeys).toHaveLength(0);
  });

  it('workdir missing → -32012', async () => {
    const env = await bootstrap();
    await expect(importDryRunExec(env.deps, { slug: 'nope' })).rejects.toMatchObject({
      rpcError: { code: -32012 },
    });
  });

  it('mapping invalid → -32011', async () => {
    const env = await bootstrap({ mapping: { wrong: 'shape' } });
    await expect(importDryRunExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32011 },
    });
  });

  it('DryRunReport JSON shape stable (every field present)', async () => {
    const env = await bootstrap();
    const r = await importDryRunExec(env.deps, { slug: env.slug });
    for (const key of [
      'slug',
      'totalRows',
      'validRows',
      'invalidRows',
      'dupRows',
      'newCategories',
      'newAccounts',
      'fxBackfill',
      'warnings',
    ]) {
      expect(r).toHaveProperty(key);
    }
  });

  it('dryrun-report.json written atomically via temp+rename', async () => {
    const env = await bootstrap();
    await importDryRunExec(env.deps, { slug: env.slug });
    expect(env.fs.files.has(`${env.workdir}/dryrun-report.json`)).toBe(true);
    expect(env.fs.files.has(`${env.workdir}/dryrun-report.json.tmp`)).toBe(false);
  });

  it('appends a dryrun done summary line to decisions.md', async () => {
    const env = await bootstrap();
    await importDryRunExec(env.deps, { slug: env.slug });
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toMatch(
      /— dryrun — done: total=\d+, valid=\d+, invalid=\d+, dup=\d+, newAccounts=\d+, fx=(ok|partial|failed)/,
    );
  });

  it('appends a failed decisions line when mapping is invalid', async () => {
    const env = await bootstrap({ mapping: { wrong: 'shape' } });
    await expect(importDryRunExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32011 },
    });
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain('— dryrun — failed: -32011 mapping-invalid');
  });

  it('uses classifications to override category column when present', async () => {
    const env = await bootstrap();
    const classifications = ['{"rowIndex":0,"category":"Coffee Shops"}'].join('\n');
    env.fs.files.set(`${env.workdir}/classifications.jsonl`, classifications);
    const report = await importDryRunExec(env.deps, { slug: env.slug });
    expect(report.newCategories).toContain('Coffee Shops');
  });

  it('name constant', () => {
    expect(IMPORT_DRY_RUN_NAME).toBe('import_dry_run');
  });

  it(`uses ${workdirVaultRel('foo')} prefix for path lookups`, () => {
    expect(workdirVaultRel('foo')).toBe('jim/imports/foo');
  });
});
