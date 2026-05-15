import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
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
  txns: TransactionsAdapter;
  account1: { id: string };
  account2: { id: string };
  db: FinanceDb;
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
  const a1 = accounts.create({ name: 'Checking', primary_currency: 'EUR' });
  const a2 = accounts.create({ name: 'Savings', primary_currency: 'EUR' });
  const txns = new TransactionsAdapter({ db, clock: fixedClock });
  return { txns, account1: a1, account2: a2, db };
}

const expense = (account_id: string, n: number) => ({
  date: '2026-04-01',
  original_amount: -100 - n,
  original_currency: 'EUR',
  description: `expense-${n}`,
  category: 'Housing',
  account_id,
});

const income = (account_id: string, n: number) => ({
  date: '2026-04-01',
  original_amount: 1000 + n,
  original_currency: 'EUR',
  description: `income-${n}`,
  category: 'Salary',
  account_id,
});

describe('TransactionsAdapter.bulkUpdate', () => {
  it('updates category + account on all selected ids and returns the count', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    const b = ctx.txns.insert(expense(ctx.account1.id, 2));
    const out = ctx.txns.bulkUpdate([a.id, b.id], {
      category: 'Other',
      account_id: ctx.account2.id,
    });
    expect(out).toEqual({ updated: 2 });
    expect(ctx.txns.get(a.id)).toMatchObject({ category: 'Other', account_id: ctx.account2.id });
    expect(ctx.txns.get(b.id)).toMatchObject({ category: 'Other', account_id: ctx.account2.id });
  });

  it('empty patch returns { updated: 0 } and writes nothing', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    const before = ctx.txns.get(a.id)?.updated_at;
    const out = ctx.txns.bulkUpdate([a.id], {});
    expect(out).toEqual({ updated: 0 });
    expect(ctx.txns.get(a.id)?.updated_at).toBe(before);
  });

  it('empty ids returns { updated: 0 }', () => {
    const ctx = makeStack();
    const out = ctx.txns.bulkUpdate([], { category: 'X' });
    expect(out).toEqual({ updated: 0 });
  });

  it('rollback on forced failure: no row is patched', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    const b = ctx.txns.insert(expense(ctx.account1.id, 2));
    expect(() =>
      ctx.db.transaction(() => {
        ctx.txns.bulkUpdate([a.id, b.id], { category: 'Other' });
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(ctx.txns.get(a.id)?.category).toBe('Housing');
    expect(ctx.txns.get(b.id)?.category).toBe('Housing');
  });

  it('patches soft-deleted rows the same as live rows (updated_at bumps)', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    ctx.txns.softDelete(a.id);
    const out = ctx.txns.bulkUpdate([a.id], { category: 'Other' });
    expect(out).toEqual({ updated: 1 });
    const row = ctx.txns.get(a.id);
    expect(row?.category).toBe('Other');
    expect(row?.updated_at).toBe(fixedClock().toISOString());
    expect(row?.deleted_at).not.toBeNull();
  });

  it('rejects forbidden fields by type construction', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    // @ts-expect-error original_amount is not assignable to BulkUpdatePatch
    ctx.txns.bulkUpdate([a.id], { original_amount: 1 });
    // @ts-expect-error original_currency is not assignable to BulkUpdatePatch
    ctx.txns.bulkUpdate([a.id], { original_currency: 'USD' });
  });

  it('performance: 1000 rows × both fields under 250ms', () => {
    const ctx = makeStack();
    const ids: string[] = [];
    ctx.db.transaction(() => {
      for (let i = 0; i < 1000; i++) {
        const t = ctx.txns.insert({
          ...expense(ctx.account1.id, i),
          description: `e-${i}`,
        });
        ids.push(t.id);
      }
    });
    const start = performance.now();
    const out = ctx.txns.bulkUpdate(ids, { category: 'Other', account_id: ctx.account2.id });
    const dur = performance.now() - start;
    expect(out.updated).toBe(1000);
    expect(dur).toBeLessThan(250);
  });
});

describe('TransactionsAdapter.bulkApplyTypeChange', () => {
  it('flips expense → income for negative rows; preserves magnitude exactly', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert({ ...expense(ctx.account1.id, 1), original_amount: -42.13 });
    const b = ctx.txns.insert({ ...expense(ctx.account1.id, 2), original_amount: -100 });
    const out = ctx.txns.bulkApplyTypeChange([a.id, b.id], 'income');
    expect(out).toEqual({ flipped: 2 });
    expect(ctx.txns.get(a.id)?.original_amount).toBe(42.13);
    expect(ctx.txns.get(b.id)?.original_amount).toBe(100);
  });

  it('no-op on rows already on target sign', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(income(ctx.account1.id, 1));
    const beforeUpdated = ctx.txns.get(a.id)?.updated_at;
    const out = ctx.txns.bulkApplyTypeChange([a.id], 'income');
    expect(out).toEqual({ flipped: 0 });
    expect(ctx.txns.get(a.id)?.updated_at).toBe(beforeUpdated);
  });

  it('mixed selection only flips the rows whose sign disagrees', () => {
    const ctx = makeStack();
    const e1 = ctx.txns.insert(expense(ctx.account1.id, 1));
    const i1 = ctx.txns.insert(income(ctx.account1.id, 1));
    const e2 = ctx.txns.insert({ ...expense(ctx.account1.id, 2), original_amount: -7 });
    const out = ctx.txns.bulkApplyTypeChange([e1.id, i1.id, e2.id], 'income');
    expect(out).toEqual({ flipped: 2 });
    expect(ctx.txns.get(e1.id)?.original_amount).toBe(
      Math.abs(expense(ctx.account1.id, 1).original_amount),
    );
    expect(ctx.txns.get(i1.id)?.original_amount).toBe(income(ctx.account1.id, 1).original_amount);
    expect(ctx.txns.get(e2.id)?.original_amount).toBe(7);
  });

  it('flip to expense forces negative sign on income rows', () => {
    const ctx = makeStack();
    const i1 = ctx.txns.insert({ ...income(ctx.account1.id, 1), original_amount: 250.5 });
    const out = ctx.txns.bulkApplyTypeChange([i1.id], 'expense');
    expect(out).toEqual({ flipped: 1 });
    expect(ctx.txns.get(i1.id)?.original_amount).toBe(-250.5);
  });

  it('atomicity: a throw inside an outer transaction rolls back the whole flip', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    expect(() =>
      ctx.db.transaction(() => {
        ctx.txns.bulkApplyTypeChange([a.id], 'income');
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(ctx.txns.get(a.id)?.original_amount).toBe(expense(ctx.account1.id, 1).original_amount);
  });

  it('soft-deleted rows are flipped same as live rows', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    ctx.txns.softDelete(a.id);
    const out = ctx.txns.bulkApplyTypeChange([a.id], 'income');
    expect(out).toEqual({ flipped: 1 });
    const row = ctx.txns.get(a.id);
    expect(row?.original_amount).toBeGreaterThan(0);
    expect(row?.updated_at).toBe(fixedClock().toISOString());
    expect(row?.deleted_at).not.toBeNull();
  });

  it('empty ids returns { flipped: 0 }', () => {
    const ctx = makeStack();
    expect(ctx.txns.bulkApplyTypeChange([], 'income')).toEqual({ flipped: 0 });
  });
});

describe('FinanceDb.transaction nested', () => {
  it('nested transaction is atomic: outer rollback discards inner writes', () => {
    const ctx = makeStack();
    const a = ctx.txns.insert(expense(ctx.account1.id, 1));
    expect(() =>
      ctx.db.transaction(() => {
        ctx.txns.bulkUpdate([a.id], { category: 'Other' });
        ctx.txns.bulkApplyTypeChange([a.id], 'income');
        throw new Error('rollback me');
      }),
    ).toThrow('rollback me');
    const row = ctx.txns.get(a.id);
    expect(row?.category).toBe('Housing');
    expect(row?.original_amount).toBe(expense(ctx.account1.id, 1).original_amount);
  });
});
