import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter, computeTxnId } from '@/transactions';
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

function makeStack(): { txns: TransactionsAdapter; account: { id: string }; db: FinanceDb } {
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
  const account = accounts.create({ name: 'Checking', primary_currency: 'EUR' });
  const txns = new TransactionsAdapter({ db, clock: fixedClock });
  return { txns, account, db };
}

const baseInput = (account_id: string) => ({
  date: '2026-04-01',
  original_amount: -100,
  original_currency: 'EUR',
  description: 'rent',
  category: 'Housing',
  account_id,
});

describe('TransactionsAdapter', () => {
  let ctx: ReturnType<typeof makeStack>;
  beforeEach(() => {
    ctx = makeStack();
  });

  it('AC1 — insert returns row with id matching computeTxnId', () => {
    const input = baseInput(ctx.account.id);
    const row = ctx.txns.insert(input);
    expect(row.id).toBe(computeTxnId(input));
    expect(ctx.txns.get(row.id)).toMatchObject({ id: row.id, category: 'Housing' });
  });

  it('AC2 — update(id, { category }) updates and bumps updated_at', () => {
    const row = ctx.txns.insert(baseInput(ctx.account.id));
    ctx.txns.update(row.id, { category: 'Other' });
    const reread = ctx.txns.get(row.id);
    expect(reread?.category).toBe('Other');
    expect(reread?.updated_at).toBe(fixedClock().toISOString());
  });

  it('AC3 — update rejects mutation of original_amount / original_currency', () => {
    const row = ctx.txns.insert(baseInput(ctx.account.id));
    expect(() => ctx.txns.update(row.id, { original_amount: 1 } as never)).toThrow(
      /cannot mutate immutable field original_amount/,
    );
    expect(() => ctx.txns.update(row.id, { original_currency: 'USD' } as never)).toThrow(
      /original_currency/,
    );
  });

  it('AC4 — softDelete sets deleted_at; get returns; list excludes by default', () => {
    const row = ctx.txns.insert(baseInput(ctx.account.id));
    ctx.txns.softDelete(row.id);
    expect(ctx.txns.get(row.id)?.deleted_at).toBe(fixedClock().toISOString());
    expect(ctx.txns.list().map((r) => r.id)).toEqual([]);
    expect(ctx.txns.list({ includeDeleted: true }).map((r) => r.id)).toEqual([row.id]);
  });

  it('AC5 — restore clears deleted_at', () => {
    const row = ctx.txns.insert(baseInput(ctx.account.id));
    ctx.txns.softDelete(row.id);
    ctx.txns.restore(row.id);
    expect(ctx.txns.get(row.id)?.deleted_at).toBeNull();
  });

  it('AC6 — hardDelete removes the row', () => {
    const row = ctx.txns.insert(baseInput(ctx.account.id));
    ctx.txns.hardDelete(row.id);
    expect(ctx.txns.get(row.id)).toBeNull();
  });

  it('AC7 — same dedup key → same id; insertOrIgnore is idempotent', () => {
    const a = ctx.txns.insert(baseInput(ctx.account.id));
    const second = ctx.txns.insertOrIgnore(baseInput(ctx.account.id));
    expect(second).toEqual({ inserted: false, id: a.id });
  });

  it('insert rejects original_amount === 0', () => {
    expect(() => ctx.txns.insert({ ...baseInput(ctx.account.id), original_amount: 0 })).toThrow(
      /non-zero/,
    );
  });

  it('list filters by date range, account, category, currency, includeDeleted', () => {
    const a = ctx.account.id;
    ctx.txns.insert({ ...baseInput(a), date: '2026-03-01', category: 'A' });
    ctx.txns.insert({ ...baseInput(a), date: '2026-04-01', category: 'B', original_amount: -200 });
    ctx.txns.insert({
      ...baseInput(a),
      date: '2026-05-01',
      category: 'C',
      original_amount: -300,
      original_currency: 'USD',
    });

    expect(ctx.txns.list({ dateFrom: '2026-04-01' }).map((r) => r.date)).toEqual([
      '2026-05-01',
      '2026-04-01',
    ]);
    expect(ctx.txns.list({ categories: ['A', 'B'] }).map((r) => r.category)).toEqual(['B', 'A']);
    expect(ctx.txns.list({ currencies: ['USD'] }).map((r) => r.original_currency)).toEqual(['USD']);
  });

  it('list filters by direction (expense / income)', () => {
    const a = ctx.account.id;
    ctx.txns.insert({ ...baseInput(a), date: '2026-03-01', original_amount: -50 });
    ctx.txns.insert({
      ...baseInput(a),
      date: '2026-03-02',
      original_amount: 200,
      category: 'Salary',
    });
    ctx.txns.insert({
      ...baseInput(a),
      date: '2026-03-03',
      original_amount: -75,
      category: 'Food',
    });

    expect(ctx.txns.list({ direction: 'expense' }).every((r) => r.original_amount < 0)).toBe(true);
    expect(ctx.txns.list({ direction: 'expense' }).length).toBe(2);
    expect(ctx.txns.list({ direction: 'income' }).every((r) => r.original_amount > 0)).toBe(true);
    expect(ctx.txns.list({ direction: 'income' }).length).toBe(1);
    expect(ctx.txns.list({ direction: 'all' }).length).toBe(3);
    expect(ctx.txns.list({}).length).toBe(3);
  });
});
