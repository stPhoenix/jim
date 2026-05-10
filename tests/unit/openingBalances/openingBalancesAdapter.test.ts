import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations } from '@/db/migrations';
import { ACCOUNTS_MIGRATION, AccountsAdapter } from '@/accounts';
import { OPENING_BALANCES_MIGRATION, OpeningBalancesAdapter } from '@/openingBalances';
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

let counter = 0;
const idGen = () => `ob-${++counter}`;

function makeOb(): { ob: OpeningBalancesAdapter; account: { id: string } } {
  counter = 0;
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, [ACCOUNTS_MIGRATION, OPENING_BALANCES_MIGRATION]);
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink: new MemorySink() }),
  });
  let ac = 0;
  const accounts = new AccountsAdapter({ db, idGenerator: () => `acct-${++ac}` });
  const account = accounts.create({ name: 'Checking', primary_currency: 'USD' });
  const ob = new OpeningBalancesAdapter({ db, idGenerator: idGen });
  return { ob, account };
}

describe('OpeningBalancesAdapter', () => {
  it('returns entries for an account sorted by date ascending (AC1)', () => {
    const { ob, account } = makeOb();
    ob.add(account.id, { date: '2026-04-01', amount: 100, currency: 'USD' });
    ob.add(account.id, { date: '2026-01-15', amount: 50, currency: 'USD' });
    ob.add(account.id, { date: '2026-03-01', amount: 75, currency: 'USD' });

    const list = ob.list(account.id);
    expect(list.map((x) => x.date)).toEqual(['2026-01-15', '2026-03-01', '2026-04-01']);
  });

  it('edit() updates only the patched fields (AC2)', () => {
    const { ob, account } = makeOb();
    const e = ob.add(account.id, { date: '2026-04-01', amount: 100, currency: 'USD' });

    ob.edit(e.id, { amount: 250, note: 'Adjustment' });

    const reread = ob.list(account.id)[0];
    expect(reread).toMatchObject({
      id: e.id,
      date: '2026-04-01',
      amount: 250,
      currency: 'USD',
      note: 'Adjustment',
    });
  });

  it('delete() removes the entry (AC3)', () => {
    const { ob, account } = makeOb();
    const e = ob.add(account.id, { date: '2026-04-01', amount: 100, currency: 'USD' });
    expect(ob.list(account.id)).toHaveLength(1);

    ob.delete(e.id);
    expect(ob.list(account.id)).toHaveLength(0);
  });

  it('list() returns [] for a non-existent account id (AC4)', () => {
    const { ob } = makeOb();
    expect(ob.list('does-not-exist')).toEqual([]);
  });

  it('accepts entries in any ISO 4217 currency (OQ-01)', () => {
    const { ob, account } = makeOb();
    ob.add(account.id, { date: '2026-04-01', amount: 100, currency: 'EUR' });
    ob.add(account.id, { date: '2026-04-02', amount: 200, currency: 'JPY' });
    const list = ob.list(account.id);
    expect(list.map((x) => x.currency)).toEqual(['EUR', 'JPY']);
  });

  it('edit() with empty patch is a no-op', () => {
    const { ob, account } = makeOb();
    const e = ob.add(account.id, { date: '2026-04-01', amount: 100, currency: 'USD' });
    ob.edit(e.id, {});
    const reread = ob.list(account.id)[0];
    expect(reread?.amount).toBe(100);
  });
});
