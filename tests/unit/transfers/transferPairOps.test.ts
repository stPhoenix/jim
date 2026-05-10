import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { TransferPairOps } from '@/transfers';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(): Promise<void> {}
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

const fixedClock = () => new Date('2026-05-10T12:00:00.000Z');

function makeStack(): {
  ops: TransferPairOps;
  txns: TransactionsAdapter;
  db: FinanceDb;
  accountA: string;
  accountB: string;
} {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, MIGRATIONS);
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
  });
  let n = 0;
  const accounts = new AccountsAdapter({ db, idGenerator: () => `acct-${++n}`, clock: fixedClock });
  const accountA = accounts.create({ name: 'A', primary_currency: 'EUR' }).id;
  const accountB = accounts.create({ name: 'B', primary_currency: 'EUR' }).id;
  const txns = new TransactionsAdapter({ db, clock: fixedClock });
  const ops = new TransferPairOps({ db, transactions: txns });
  return { ops, txns, db, accountA, accountB };
}

describe('TransferPairOps.softDeletePair', () => {
  it('AC8 — soft-deletes both halves in a single transaction', async () => {
    const { ops, txns, db, accountA, accountB } = makeStack();
    txns.insert({
      date: '2026-05-10',
      original_amount: -200,
      original_currency: 'EUR',
      description: 'out',
      category: 'Transfer',
      account_id: accountA,
      transfer_id: 'xfer-A',
    });
    txns.insert({
      date: '2026-05-10',
      original_amount: 200,
      original_currency: 'EUR',
      description: 'in',
      category: 'Transfer',
      account_id: accountB,
      transfer_id: 'xfer-A',
    });
    await db.flush();
    expect(db.isDirty()).toBe(false);

    const result = ops.softDeletePair('xfer-A');

    expect(result.softDeleted).toBe(2);
    expect(db.isDirty()).toBe(true); // single transaction → single dirty flip
    expect(txns.list().length).toBe(0); // both excluded by default
    expect(txns.list({ includeDeleted: true }).length).toBe(2);
  });

  it('unlinkPair clears transfer_id on both halves in one transaction', async () => {
    const { ops, txns, db, accountA, accountB } = makeStack();
    txns.insert({
      date: '2026-05-10',
      original_amount: -50,
      original_currency: 'EUR',
      description: 'out',
      category: 'Transfer',
      account_id: accountA,
      transfer_id: 'xfer-B',
    });
    txns.insert({
      date: '2026-05-10',
      original_amount: 50,
      original_currency: 'EUR',
      description: 'in',
      category: 'Transfer',
      account_id: accountB,
      transfer_id: 'xfer-B',
    });
    await db.flush();

    const result = ops.unlinkPair('xfer-B');

    expect(result.unlinked).toBe(2);
    expect(txns.list().every((t) => t.transfer_id === null)).toBe(true);
  });
});
