import { describe, expect, it } from 'vitest';
import { shapeCashflow, type CashflowInput } from '@/charts/cashflowData';
import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';

const txn = (over: Partial<Transaction>): Transaction => ({
  id: over.id ?? 't',
  date: over.date ?? '2026-01-15',
  original_amount: over.original_amount ?? -100,
  original_currency: 'EUR',
  description: 'x',
  category: over.category ?? 'X',
  account_id: over.account_id ?? 'acct-1',
  transaction_id: null,
  transfer_id: over.transfer_id ?? null,
  deleted_at: over.deleted_at ?? null,
  created_at: '2026-01-15',
  updated_at: '2026-01-15',
});

const identity = (t: Transaction) => t.original_amount;

describe('shapeCashflow', () => {
  it('AC1+AC2 — produces month buckets with income/expense/net', () => {
    const input: CashflowInput = {
      txns: [
        txn({ id: 'a', date: '2026-01-15', original_amount: -100 }),
        txn({ id: 'b', date: '2026-01-20', original_amount: 250 }),
        txn({ id: 'c', date: '2026-02-01', original_amount: -50 }),
      ],
      transferStatus: new Map(),
      accountFilterActive: false,
      convertSync: identity,
    };
    const r = shapeCashflow(input);
    expect(r.buckets).toEqual([
      { month: '2026-01', income: 250, expense: 100, net: 150 },
      { month: '2026-02', income: 0, expense: 50, net: -50 },
    ]);
  });

  it('AC3 — excludes paired/orphan transfers when accountFilterActive=false', () => {
    const status: ReadonlyMap<string, TransferStatus['kind']> = new Map([['x', 'paired']]);
    const input: CashflowInput = {
      txns: [
        txn({ id: 'x', date: '2026-01-15', original_amount: -100, transfer_id: 'X' }),
        txn({ id: 'y', date: '2026-01-15', original_amount: -50 }),
      ],
      transferStatus: status,
      accountFilterActive: false,
      convertSync: identity,
    };
    expect(shapeCashflow(input).buckets).toEqual([
      { month: '2026-01', income: 0, expense: 50, net: -50 },
    ]);
  });

  it('AC3 — keeps transfers when accountFilterActive=true', () => {
    const status: ReadonlyMap<string, TransferStatus['kind']> = new Map([['x', 'paired']]);
    const input: CashflowInput = {
      txns: [
        txn({ id: 'x', date: '2026-01-15', original_amount: -100, transfer_id: 'X' }),
        txn({ id: 'y', date: '2026-01-15', original_amount: -50 }),
      ],
      transferStatus: status,
      accountFilterActive: true,
      convertSync: identity,
    };
    expect(shapeCashflow(input).buckets[0]?.expense).toBe(150);
  });

  it('AC4 — empty list → empty buckets', () => {
    expect(
      shapeCashflow({
        txns: [],
        transferStatus: new Map(),
        accountFilterActive: false,
        convertSync: identity,
      }).buckets,
    ).toEqual([]);
  });

  it('flips ratePending when a row converts to null', () => {
    const input: CashflowInput = {
      txns: [txn({ original_amount: -10 })],
      transferStatus: new Map(),
      accountFilterActive: false,
      convertSync: () => null,
    };
    expect(shapeCashflow(input).ratePending).toBe(true);
  });
});
