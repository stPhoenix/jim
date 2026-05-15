import { beforeAll, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { linkTransferPair } from '@/transfers/transferPairOps';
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
function tickingClock(startIso: string): () => Date {
  let n = 0;
  const start = new Date(startIso).getTime();
  return () => new Date(start + n++ * 1000);
}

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
  const accounts = new AccountsAdapter({
    db,
    idGenerator: () => `acct-${++n}`,
    clock: fixedClock,
  });
  const a = accounts.create({ name: 'Checking', primary_currency: 'USD' });
  const b = accounts.create({ name: 'Savings', primary_currency: 'USD' });
  const txns = new TransactionsAdapter({ db, clock: tickingClock('2026-05-11T09:00:00.000Z') });
  const out = txns.insert({
    date: '2026-05-10',
    original_amount: -250,
    original_currency: 'USD',
    description: 'wire',
    category: 'Transfer',
    account_id: a.id,
  });
  const inf = txns.insert({
    date: '2026-05-10',
    original_amount: 250,
    original_currency: 'USD',
    description: 'wire',
    category: 'Transfer',
    account_id: b.id,
  });
  return { db, txns, accounts, out, inf };
}

describe('linkTransferPair', () => {
  it('AC1 — writes a fresh transfer_id to both rows and bumps updated_at', () => {
    const { db, txns, out, inf } = makeStack();
    const info = linkTransferPair(out, inf, {
      db,
      transactions: txns,
      idGenerator: () => 'xfer-deterministic',
    });

    expect(info.transferId).toBe('xfer-deterministic');
    const persistedOut = txns.get(out.id)!;
    const persistedIn = txns.get(inf.id)!;
    expect(persistedOut.transfer_id).toBe('xfer-deterministic');
    expect(persistedIn.transfer_id).toBe('xfer-deterministic');
    expect(persistedOut.updated_at).not.toBe(out.updated_at);
    expect(persistedIn.updated_at).not.toBe(inf.updated_at);
  });

  it('AC2 — atomic: rollback when the second write fails leaves no row with transfer_id', () => {
    const { db, txns, out, inf } = makeStack();
    const wrappedUpdate = vi.spyOn(txns, 'update');
    let calls = 0;
    wrappedUpdate.mockImplementation((id, patch) => {
      calls++;
      if (calls === 2) {
        throw new Error('simulated second-write failure');
      }
      TransactionsAdapter.prototype.update.call(txns, id, patch);
    });

    expect(() =>
      linkTransferPair(out, inf, { db, transactions: txns, idGenerator: () => 'xfer-x' }),
    ).toThrow(/second-write failure/);

    wrappedUpdate.mockRestore();
    const persistedOut = txns.get(out.id)!;
    const persistedIn = txns.get(inf.id)!;
    expect(persistedOut.transfer_id).toBeNull();
    expect(persistedIn.transfer_id).toBeNull();
  });

  it('AC5 — Notice payload format: amount, currency, from → to (using account names)', () => {
    const { db, txns, out, inf } = makeStack();
    const notifyMessages: string[] = [];
    linkTransferPair(out, inf, {
      db,
      transactions: txns,
      idGenerator: () => 'xfer-1',
      notify: (m) => notifyMessages.push(m),
      formatAmount: (amount, currency) => `${currency} ${amount.toFixed(2)}`,
      accountName: (id) => (id === out.account_id ? 'Checking' : 'Savings'),
    });

    expect(notifyMessages).toHaveLength(1);
    expect(notifyMessages[0]).toBe('Linked transfer: USD 250.00 · Checking → Savings');
  });

  it('AC6 — does NOT mutate original_amount/currency/description/category/account_id/transaction_id/date/created_at/deleted_at', () => {
    const { db, txns, out, inf } = makeStack();
    linkTransferPair(out, inf, { db, transactions: txns, idGenerator: () => 'xfer-immut' });
    const after = txns.get(out.id)!;
    expect(after.original_amount).toBe(out.original_amount);
    expect(after.original_currency).toBe(out.original_currency);
    expect(after.description).toBe(out.description);
    expect(after.category).toBe(out.category);
    expect(after.account_id).toBe(out.account_id);
    expect(after.transaction_id).toBe(out.transaction_id);
    expect(after.date).toBe(out.date);
    expect(after.created_at).toBe(out.created_at);
    expect(after.deleted_at).toBe(out.deleted_at);
  });

  it('AC4 — invokes onLinked with the resulting pair info', () => {
    const { db, txns, out, inf } = makeStack();
    const onLinked = vi.fn();
    linkTransferPair(out, inf, {
      db,
      transactions: txns,
      idGenerator: () => 'xfer-cb',
      onLinked,
    });
    expect(onLinked).toHaveBeenCalledTimes(1);
    expect(onLinked.mock.calls[0][0]).toMatchObject({
      transferId: 'xfer-cb',
      outflow: { id: out.id },
      inflow: { id: inf.id },
    });
  });

  it('refuses to link when one half already carries a transfer_id', () => {
    const { db, txns, out, inf } = makeStack();
    txns.update(out.id, { transfer_id: 'existing' });
    const fresh = txns.get(out.id)!;
    expect(() =>
      linkTransferPair(fresh, inf, { db, transactions: txns, idGenerator: () => 'xfer-x' }),
    ).toThrow(/already linked/);
  });

  it('refuses to link same-account halves', () => {
    const { db, txns, accounts } = makeStack();
    const acctOnly = accounts.create({ name: 'Solo', primary_currency: 'USD' });
    const a1 = txns.insert({
      date: '2026-05-10',
      original_amount: -100,
      original_currency: 'USD',
      description: 'a',
      category: 'X',
      account_id: acctOnly.id,
    });
    const a2 = txns.insert({
      date: '2026-05-10',
      original_amount: 100,
      original_currency: 'USD',
      description: 'b',
      category: 'X',
      account_id: acctOnly.id,
    });
    expect(() => linkTransferPair(a1, a2, { db, transactions: txns })).toThrow(/same account/);
  });

  it('refuses to link same-sign halves', () => {
    const { db, txns, out, inf } = makeStack();
    const sameSign = { ...inf, original_amount: -inf.original_amount };
    expect(() => linkTransferPair(out, sameSign, { db, transactions: txns })).toThrow(/same sign/);
  });

  it('refuses to link soft-deleted halves', () => {
    const { db, txns, out, inf } = makeStack();
    txns.softDelete(inf.id);
    const fresh = txns.get(inf.id)!;
    expect(() => linkTransferPair(out, fresh, { db, transactions: txns })).toThrow(/soft-deleted/);
  });

  it('produces a stable pairKey regardless of arg order', () => {
    const { db, txns, out, inf } = makeStack();
    const info1 = linkTransferPair(out, inf, {
      db,
      transactions: txns,
      idGenerator: () => 'xfer-a',
    });
    const fresh = makeStack();
    const info2 = linkTransferPair(fresh.inf, fresh.out, {
      db: fresh.db,
      transactions: fresh.txns,
      idGenerator: () => 'xfer-b',
    });
    expect(info1.pairKey).toBe(info2.pairKey);
  });
});
