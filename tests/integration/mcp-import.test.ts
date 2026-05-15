import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { CategoriesAdapter } from '@/categories';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import type { BinaryFileAdapter } from '@/db/types';
import { runImport } from '@/import';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import { readState } from '@/mcp/workdir';
import { categoriesExistingExec } from '@/mcp/tools/categoriesExisting';
import { buildVaultInfo } from '@/mcp/tools/vaultInfo';
import { csvInspectExec } from '@/mcp/tools/csvInspect';
import { importCreateWorkdirExec } from '@/mcp/tools/importWorkdir';
import { importWriteMappingExec } from '@/mcp/tools/importMapping';
import { importWriteClassificationsExec } from '@/mcp/tools/importClassifications';
import { importDryRunExec, type DryRunDedupIndex } from '@/mcp/tools/importDryRun';
import {
  importCommitExec,
  _resetCommitQueueForTests,
  type FxBackfillStatus,
} from '@/mcp/tools/importCommit';
import { importGetStateExec } from '@/mcp/tools/importState';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryBinaryAdapter implements BinaryFileAdapter {
  readonly files = new Map<string, ArrayBuffer>();
  readonly dirs = new Set<string>();
  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }
  async readBinary(path: string): Promise<ArrayBuffer> {
    const buf = this.files.get(path);
    if (!buf) throw new Error(`ENOENT ${path}`);
    return buf;
  }
  async writeBinary(path: string, data: ArrayBuffer): Promise<void> {
    this.files.set(path, data);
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

const FIXTURE_DIR = path.resolve(__dirname, '../fixtures/mcp-import');
const FIXTURE_CSV = readFileSync(path.join(FIXTURE_DIR, 'sample.csv'), 'utf8');

const T = new Date('2026-05-11T18:30:42.000Z');

const MAPPING = {
  csvFields: {
    date: 'trans_date',
    description: 'memo',
    amount: 'amount',
    currency: 'curr',
    account: 'acct',
  },
  dateFormat: 'yyyy-MM-dd',
  amountSign: 'as-is' as const,
};

const CATEGORY_BY_INDEX: Record<number, string> = {
  0: 'Coffee & Snacks',
  1: 'Salary',
  2: 'Groceries',
  3: 'Pharmacy',
  4: 'Restaurants',
  5: 'Subscriptions',
  6: 'Utilities',
  7: 'Transfer',
  8: 'Transfer',
  9: 'Subscriptions',
  10: 'Coffee & Snacks',
  11: 'Fuel',
  12: 'Coffee & Snacks',
  13: 'Entertainment',
  14: 'Pharmacy',
  15: 'Internet & Phone',
  16: 'Subscriptions',
  17: 'Restaurants',
  18: 'Bonus',
  19: 'Subscriptions',
};

function buildClassifications(): Array<{ rowIndex: number; category: string }> {
  return Object.entries(CATEGORY_BY_INDEX).map(([idx, category]) => ({
    rowIndex: Number(idx),
    category,
  }));
}

describe('MCP import end-to-end (smoke fixture)', () => {
  let fs: MemoryFs;
  let sink: MemorySink;
  let logger: Logger;
  let mcpLog: McpLog;
  let financeDb: FinanceDb;

  beforeEach(async () => {
    _resetCommitQueueForTests();
    fs = new MemoryFs();
    fs.files.set('imports/sample.csv', FIXTURE_CSV);
    sink = new MemorySink();
    logger = new Logger({ sink, minLevel: 'debug' });
    mcpLog = new McpLog(logger);

    const adapter = new MemoryBinaryAdapter();
    const sqlDb = new SQL.Database();
    applyMigrations(sqlDb, MIGRATIONS, logger);
    financeDb = new FinanceDb({
      db: sqlDb,
      adapter,
      path: '.jim/finance/db.sqlite',
      logger,
      debounceMs: 0,
    });
  });

  it('drives vault_info → csv_inspect → create_workdir → write_mapping → write_classifications → dry_run → commit', async () => {
    // vault_info
    const vault = buildVaultInfo({
      vaultName: () => 'Sample Vault',
      vaultPath: () => '/home/test/vault',
      jimVersion: () => '0.1.0',
      mcpLog,
    });
    expect(vault.apiVersion).toBe('1.2');

    // create_workdir
    const workdir = await importCreateWorkdirExec(
      { fs, mcpLog, clock: () => T },
      { csvPath: 'imports/sample.csv' },
    );
    expect(workdir.slug).toMatch(/^sample-\d{4}-\d{2}-\d{2}-\d{6}$/);

    // csv_inspect
    const profile = await csvInspectExec(
      {
        fs,
        mcpLog,
        readText: async (resolved) =>
          resolved.kind === 'absolute' ? fs.read(resolved.abs) : fs.read(resolved.vaultRel),
      },
      { csvPath: 'imports/sample.csv', slug: workdir.slug },
    );
    expect(profile.headers).toEqual(['trans_date', 'memo', 'amount', 'curr', 'acct']);
    expect(profile.rowCount).toBe(20);
    expect(profile.perColumn.trans_date!.typeGuess).toBe('date');
    expect(profile.perColumn.amount!.typeGuess).toBe('number');
    expect([...profile.perColumn.curr!.currencyHints].sort()).toEqual(['EUR', 'USD']);

    // determinism
    const profile2 = await csvInspectExec(
      {
        fs,
        mcpLog,
        readText: async (resolved) =>
          resolved.kind === 'absolute' ? fs.read(resolved.abs) : fs.read(resolved.vaultRel),
      },
      { csvPath: 'imports/sample.csv', slug: workdir.slug },
    );
    expect(JSON.stringify(profile)).toBe(JSON.stringify(profile2));

    // write_mapping
    await importWriteMappingExec(
      { fs, mcpLog, clock: () => T },
      { slug: workdir.slug, mapping: MAPPING },
    );
    const afterMapping = await readState(fs, workdir.slug);
    expect(afterMapping.phase).toBe('map');

    // write_classifications
    const classifications = buildClassifications();
    const allowedCategories = Array.from(new Set(classifications.map((c) => c.category))).sort();
    const classResult = await importWriteClassificationsExec(
      {
        fs,
        mcpLog,
        clock: () => T,
        categoriesExisting: async () => {
          const r = await categoriesExistingExec({
            mcpLog,
            db: async () => new CategoriesAdapter({ db: financeDb }),
          });
          return r.categories;
        },
      },
      { slug: workdir.slug, items: classifications, allowedCategories },
    );
    expect(classResult).toEqual({ ok: true, written: 20, totalRecorded: 20 });
    const afterClass = await readState(fs, workdir.slug);
    expect(afterClass.phase).toBe('classify');

    // dry_run
    const dryRun = await importDryRunExec(
      {
        fs,
        mcpLog,
        categoriesExisting: async () => [],
        buildDedupIndex: async (): Promise<DryRunDedupIndex> => ({
          accountIdByName: new Map(),
          txnByHash: new Map(),
        }),
        fxReachable: async () => true,
        fxRateExists: async () => false,
        clock: () => T,
      },
      { slug: workdir.slug },
    );
    expect(dryRun.totalRows).toBe(20);
    // First row (Coffee shop, 2026-01-02, -4.50) and row 12 (also 2026-01-02 Coffee shop -4.50)
    // -> intra-CSV dup; in the dry-run dedup index we have empty DB so no DB-level dup is reported.
    // Both invalid + dup arrays must exist as arrays.
    expect(dryRun.invalidRows).toEqual([]);
    expect([...dryRun.fxBackfill.map((f) => f.currency)].sort()).toEqual(['EUR', 'USD']);
    expect([...dryRun.newAccounts].sort()).toEqual(['Bank', 'Card', 'Savings']);
    expect(dryRun.newCategories).toContain('Coffee & Snacks');
    const afterDry = await readState(fs, workdir.slug);
    expect(afterDry.phase).toBe('dryrun');

    // commit — with mock FX backfill
    const fxStatus: FxBackfillStatus = 'partial';
    const commit = await importCommitExec(
      {
        fs,
        mcpLog,
        runImport: async (canonical) => {
          const accounts = new AccountsAdapter({ db: financeDb });
          const transactions = new TransactionsAdapter({ db: financeDb });
          return await runImport({
            text: canonical,
            accounts,
            transactions,
            db: financeDb,
            logger,
            convert: async () => null,
          });
        },
        backfillFx: async () => fxStatus,
        clock: () => T,
      },
      { slug: workdir.slug },
    );
    expect(commit.fxBackfillStatus).toBe('partial');
    expect(commit.inserted).toBeGreaterThan(0);
    expect(commit.inserted + commit.skipped + commit.failed).toBeGreaterThan(0);
    const finalState = await readState(fs, workdir.slug);
    expect(finalState.phase).toBe('done');
    expect(fs.files.has(`${workdir.vaultRelWorkdir}/result.json`)).toBe(true);

    // import_get_state can read it back
    const recovered = await importGetStateExec({ fs, mcpLog }, { slug: workdir.slug });
    expect(recovered.phase).toBe('done');

    // FR-20: the commit emits the import event directly through McpLog.
    // (mcp.tool.invoke.* fires from the handler wrappers, not from the exec
    // functions this test drives — see F04 logging.test.ts for that path.)
    const events = sink.lines
      .map((l) => l.trim().match(/^\S+\s+\[\S+\]\s+(\S+)/)?.[1])
      .filter((e): e is string => Boolean(e));
    expect(events).toContain('mcp.import.commit');
  });

  it('dry_run dupRows surface when DB already holds matching txn ids', async () => {
    // Seed: insert one txn matching row 1 into DB so dry-run dup detection fires.
    const adapter = new MemoryBinaryAdapter();
    const sqlDb2 = new SQL.Database();
    applyMigrations(sqlDb2, MIGRATIONS, logger);
    const db2 = new FinanceDb({
      db: sqlDb2,
      adapter,
      path: '.jim/finance/db.sqlite',
      logger,
      debounceMs: 0,
    });
    const accounts = new AccountsAdapter({ db: db2 });
    const card = accounts.create({ name: 'Card', primary_currency: 'EUR' });
    const txns = new TransactionsAdapter({ db: db2 });
    txns.insert({
      date: '2026-01-02',
      original_amount: -4.5,
      original_currency: 'EUR',
      account_id: card.id,
      description: 'Coffee shop',
      category: 'Coffee & Snacks',
    });

    const workdir = await importCreateWorkdirExec(
      { fs, mcpLog, clock: () => T },
      { csvPath: 'imports/sample.csv' },
    );
    await csvInspectExec(
      {
        fs,
        mcpLog,
        readText: async (resolved) =>
          resolved.kind === 'absolute' ? fs.read(resolved.abs) : fs.read(resolved.vaultRel),
      },
      { csvPath: 'imports/sample.csv', slug: workdir.slug },
    );
    await importWriteMappingExec(
      { fs, mcpLog, clock: () => T },
      { slug: workdir.slug, mapping: MAPPING },
    );

    const classifications = buildClassifications();
    const allowedCategories = Array.from(new Set(classifications.map((c) => c.category))).sort();
    await importWriteClassificationsExec(
      {
        fs,
        mcpLog,
        clock: () => T,
        categoriesExisting: async () => {
          const r = await categoriesExistingExec({
            mcpLog,
            db: async () => new CategoriesAdapter({ db: db2 }),
          });
          return r.categories;
        },
      },
      { slug: workdir.slug, items: classifications, allowedCategories },
    );

    const accountIdByName = new Map<string, string>();
    for (const a of accounts.list({ includeArchived: true })) accountIdByName.set(a.name, a.id);
    const txnByHash = new Map<string, string>();
    for (const t of txns.list({ includeDeleted: true })) txnByHash.set(t.id, t.id);

    const dryRun = await importDryRunExec(
      {
        fs,
        mcpLog,
        categoriesExisting: async () => [],
        buildDedupIndex: async () => ({ accountIdByName, txnByHash }),
        fxReachable: async () => true,
        fxRateExists: async () => true,
        clock: () => T,
      },
      { slug: workdir.slug },
    );
    expect(dryRun.dupRows.length).toBeGreaterThanOrEqual(1);
    expect(dryRun.fxBackfill.every((f) => f.status === 'ok')).toBe(true);
  });
});
