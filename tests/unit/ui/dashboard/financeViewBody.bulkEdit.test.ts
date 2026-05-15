import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { commitBulkEdit } from '@/transactions/bulkEditCommit';
import type { TransferStatusKind } from '@/transactions/bulkEditPreflight';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';
import type { Transaction } from '@/transactions/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class CaptureSink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class StubAdapter implements BinaryFileAdapter {
  async exists(): Promise<boolean> {
    return false;
  }
  async mkdir(): Promise<void> {}
  async readBinary(): Promise<ArrayBuffer> {
    throw new Error('unused');
  }
  async writeBinary(): Promise<void> {}
}

const clock = () => new Date('2026-05-10T12:00:00.000Z');

interface World {
  readonly db: FinanceDb;
  readonly txns: TransactionsAdapter;
  readonly account1: { id: string };
  readonly account2: { id: string };
  readonly logger: Logger;
  readonly sink: CaptureSink;
  readonly notify: ReturnType<typeof vi.fn>;
}

function makeWorld(): World {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, MIGRATIONS);
  const sink = new CaptureSink();
  const logger = new Logger({ sink, clock });
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger,
  });
  let n = 0;
  const accounts = new AccountsAdapter({ db, idGenerator: () => `acct-${++n}`, clock });
  const a1 = accounts.create({ name: 'Checking', primary_currency: 'EUR' });
  const a2 = accounts.create({ name: 'Savings', primary_currency: 'EUR' });
  const txns = new TransactionsAdapter({ db, clock });
  return { db, txns, account1: a1, account2: a2, logger, sink, notify: vi.fn() };
}

function insertExpense(w: World, n: number, amount = -100): Transaction {
  return w.txns.insert({
    date: '2026-04-01',
    original_amount: amount,
    original_currency: 'EUR',
    description: `expense-${n}`,
    category: 'Housing',
    account_id: w.account1.id,
  });
}

function insertTransferPair(
  w: World,
  transferId: string,
  amount = 500,
): readonly [Transaction, Transaction] {
  const out = w.txns.insert({
    date: '2026-04-15',
    original_amount: -amount,
    original_currency: 'EUR',
    description: `transfer-${transferId}-out`,
    category: 'Transfer',
    account_id: w.account1.id,
    transfer_id: transferId,
  });
  const inc = w.txns.insert({
    date: '2026-04-15',
    original_amount: amount,
    original_currency: 'EUR',
    description: `transfer-${transferId}-in`,
    category: 'Transfer',
    account_id: w.account2.id,
    transfer_id: transferId,
  });
  return [out, inc];
}

function buildIndex(w: World): {
  txnsById: Map<string, Transaction>;
  statusMap: Map<string, TransferStatusKind>;
  halvesById: Map<string, readonly Transaction[]>;
} {
  const all = w.txns.list({ includeDeleted: true });
  const txnsById = new Map<string, Transaction>();
  for (const t of all) txnsById.set(t.id, t);
  const halvesById = new Map<string, Transaction[]>();
  for (const t of all) {
    if (t.transfer_id !== null) {
      const arr = halvesById.get(t.transfer_id) ?? [];
      arr.push(t);
      halvesById.set(t.transfer_id, arr);
    }
  }
  const statusMap = new Map<string, TransferStatusKind>();
  for (const halves of halvesById.values()) {
    if (halves.length === 2) {
      for (const h of halves) statusMap.set(h.id, 'paired');
    } else {
      for (const h of halves) statusMap.set(h.id, 'orphan');
    }
  }
  return {
    txnsById,
    statusMap,
    halvesById: halvesById as Map<string, readonly Transaction[]>,
  };
}

describe('commitBulkEdit', () => {
  let world: World;
  beforeEach(() => {
    world = makeWorld();
  });

  it('AC3 — patches category + account on clean selection; notify fires with affected count', () => {
    const a = insertExpense(world, 1);
    const b = insertExpense(world, 2);
    const idx = buildIndex(world);
    const out = commitBulkEdit({
      db: world.db,
      txns: world.txns,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [a.id, b.id],
      values: { category: 'Other', account_id: world.account2.id },
      resolution: {},
      logger: world.logger,
      notify: world.notify,
    });
    expect(out.affected).toBe(2);
    expect(out.fields).toEqual(['category', 'account']);
    expect(world.notify).toHaveBeenCalledWith('Updated 2 transactions', 'success');
    expect(world.txns.get(a.id)?.category).toBe('Other');
    expect(world.txns.get(b.id)?.account_id).toBe(world.account2.id);
  });

  it('AC4 — soft-deleted rows are patched and updated_at bumps', () => {
    const a = insertExpense(world, 1);
    world.txns.softDelete(a.id);
    const before = world.txns.get(a.id)?.updated_at;
    const later = new Date(Date.parse(before!) + 60_000).toISOString();
    const txnsAfterClock = new TransactionsAdapter({
      db: world.db,
      clock: () => new Date(later),
    });
    const idx = buildIndex(world);
    commitBulkEdit({
      db: world.db,
      txns: txnsAfterClock,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [a.id],
      values: { category: 'Other' },
      resolution: {},
      logger: world.logger,
    });
    const row = world.txns.get(a.id);
    expect(row?.category).toBe('Other');
    expect(row?.updated_at).toBe(later);
    expect(row?.deleted_at).not.toBeNull();
  });

  it('AC5 unlink — account change unlinks paired pair before applying; both halves patched', () => {
    const [outHalf, inHalf] = insertTransferPair(world, 'tr-1');
    const idx = buildIndex(world);
    const out = commitBulkEdit({
      db: world.db,
      txns: world.txns,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [outHalf.id, inHalf.id],
      values: { account_id: world.account2.id },
      resolution: { accountConflictResolution: 'unlink-and-apply' },
      logger: world.logger,
    });
    expect(out.unlinkedPairs).toBe(1);
    expect(out.affected).toBe(2);
    expect(world.txns.get(outHalf.id)?.transfer_id).toBeNull();
    expect(world.txns.get(inHalf.id)?.transfer_id).toBeNull();
    expect(world.txns.get(outHalf.id)?.account_id).toBe(world.account2.id);
    expect(world.txns.get(inHalf.id)?.account_id).toBe(world.account2.id);
  });

  it('AC5 skip — paired halves omitted from working set; skippedRows reported', () => {
    const [outHalf, inHalf] = insertTransferPair(world, 'tr-1');
    const clean = insertExpense(world, 1);
    const idx = buildIndex(world);
    const out = commitBulkEdit({
      db: world.db,
      txns: world.txns,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [outHalf.id, inHalf.id, clean.id],
      values: { account_id: world.account2.id },
      resolution: { accountConflictResolution: 'skip' },
      logger: world.logger,
    });
    expect(out.skippedRows).toBe(2);
    expect(out.unlinkedPairs).toBe(0);
    expect(world.txns.get(outHalf.id)?.account_id).toBe(world.account1.id);
    expect(world.txns.get(inHalf.id)?.account_id).toBe(world.account2.id);
    expect(world.txns.get(clean.id)?.account_id).toBe(world.account2.id);
  });

  it('AC6 — category bulk-edit on a paired half propagates to partner without fallback', () => {
    const [outHalf, inHalf] = insertTransferPair(world, 'tr-2');
    const idx = buildIndex(world);
    commitBulkEdit({
      db: world.db,
      txns: world.txns,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [outHalf.id],
      values: { category: 'Investments' },
      resolution: {},
      logger: world.logger,
    });
    expect(world.txns.get(outHalf.id)?.category).toBe('Investments');
    expect(world.txns.get(inHalf.id)?.category).toBe('Investments');
  });

  it('AC7 — atomic: a failure during commit rolls back unlink + patch', () => {
    const [outHalf, inHalf] = insertTransferPair(world, 'tr-3');
    const idx = buildIndex(world);
    const failingTxns = new TransactionsAdapter({ db: world.db });
    const real = failingTxns.bulkApplyTypeChange.bind(failingTxns);
    failingTxns.bulkApplyTypeChange = ((..._args: unknown[]) => {
      void real;
      throw new Error('boom');
    }) as typeof failingTxns.bulkApplyTypeChange;
    expect(() =>
      commitBulkEdit({
        db: world.db,
        txns: failingTxns,
        txnsById: idx.txnsById,
        transferStatusMap: idx.statusMap,
        transferHalvesById: idx.halvesById,
        ids: [outHalf.id, inHalf.id],
        values: { target_type: 'income' },
        resolution: { typeConflictResolution: 'unlink-and-apply' },
        logger: world.logger,
      }),
    ).toThrow('boom');
    expect(world.txns.get(outHalf.id)?.transfer_id).toBe('tr-3');
    expect(world.txns.get(inHalf.id)?.transfer_id).toBe('tr-3');
  });

  it('AC8 — logs structured txn.bulkEdit at info; no PII fields', () => {
    const a = insertExpense(world, 1);
    const b = insertExpense(world, 2);
    const idx = buildIndex(world);
    commitBulkEdit({
      db: world.db,
      txns: world.txns,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [a.id, b.id],
      values: { category: 'Other' },
      resolution: {},
      logger: world.logger,
      notify: world.notify,
    });
    const line = world.sink.lines.find((l) => l.includes('txn.bulkEdit'));
    expect(line).toBeDefined();
    expect(line).toContain('[info]');
    expect(line).toContain('txn.bulkEdit');
    expect(line).toContain('"fields":["category"]');
    expect(line).not.toMatch(/expense-1|expense-2/);
    expect(line).not.toMatch(/-100/);
  });

  it('type-only flip on clean selection flips sign', () => {
    const a = insertExpense(world, 1, -50);
    const b = insertExpense(world, 2, -25);
    const idx = buildIndex(world);
    commitBulkEdit({
      db: world.db,
      txns: world.txns,
      txnsById: idx.txnsById,
      transferStatusMap: idx.statusMap,
      transferHalvesById: idx.halvesById,
      ids: [a.id, b.id],
      values: { target_type: 'income' },
      resolution: {},
      logger: world.logger,
    });
    expect(world.txns.get(a.id)?.original_amount).toBe(50);
    expect(world.txns.get(b.id)?.original_amount).toBe(25);
  });
});
