import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { runRetentionSweep } from '@/retention';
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

function makeStack() {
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
  const account = accounts.create({ name: 'A', primary_currency: 'EUR' });
  const txns = new TransactionsAdapter({ db, clock: fixedClock });
  return { db, account, txns };
}

const baseInput = (account_id: string, date = '2026-04-01') => ({
  date,
  original_amount: -100,
  original_currency: 'EUR',
  description: `txn-${date}`,
  category: 'X',
  account_id,
});

describe('runRetentionSweep', () => {
  it('AC1 — hard-deletes a txn whose deleted_at is 31 days ago when retentionDays=30', async () => {
    const { db, txns, account } = makeStack();
    const t = txns.insert(baseInput(account.id));
    txns.softDelete(t.id);
    // override deleted_at to 31 days before "now"
    db.run('UPDATE transactions SET deleted_at = ? WHERE id = ?', [
      '2026-04-09T00:00:00.000Z',
      t.id,
    ]);

    const result = runRetentionSweep({
      db,
      transactions: txns,
      retentionDays: 30,
      now: new Date('2026-05-10T00:00:00.000Z'),
      logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
    });

    expect(result.removed).toBe(1);
    expect(txns.get(t.id)).toBeNull();
  });

  it('AC2 — preserves a txn deleted 29 days ago', async () => {
    const { db, txns, account } = makeStack();
    const t = txns.insert(baseInput(account.id));
    txns.softDelete(t.id);
    db.run('UPDATE transactions SET deleted_at = ? WHERE id = ?', [
      '2026-04-11T00:00:00.000Z',
      t.id,
    ]);

    const result = runRetentionSweep({
      db,
      transactions: txns,
      retentionDays: 30,
      now: new Date('2026-05-10T00:00:00.000Z'),
      logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
    });

    expect(result.removed).toBe(0);
    expect(txns.get(t.id)).not.toBeNull();
  });

  it('AC3 — never touches deleted_at = null txns', async () => {
    const { db, txns, account } = makeStack();
    const t = txns.insert(baseInput(account.id));

    const result = runRetentionSweep({
      db,
      transactions: txns,
      retentionDays: 0,
      now: new Date('2030-01-01'),
      logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
    });

    expect(result.removed).toBe(0);
    expect(txns.get(t.id)).not.toBeNull();
  });

  it('AC4 — sweep runs in single transaction (single dirty flip)', async () => {
    const { db, txns, account } = makeStack();
    const a = txns.insert(baseInput(account.id, '2026-01-01'));
    const b = txns.insert(baseInput(account.id, '2026-01-02'));
    txns.softDelete(a.id);
    txns.softDelete(b.id);
    db.run('UPDATE transactions SET deleted_at = ? WHERE id IN (?, ?)', [
      '2026-01-15T00:00:00.000Z',
      a.id,
      b.id,
    ]);
    await db.flush();
    expect(db.isDirty()).toBe(false);

    runRetentionSweep({
      db,
      transactions: txns,
      retentionDays: 30,
      now: new Date('2026-05-10T00:00:00.000Z'),
      logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
    });

    expect(db.isDirty()).toBe(true);
  });
});
