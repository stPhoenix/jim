import { describe, expect, it } from 'vitest';
import {
  expenseByCategory,
  expenseVsIncome,
  incomeByCategory,
  type PieDataInput,
} from '@/charts/pieData';
import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';

const txn = (over: Partial<Transaction>): Transaction => ({
  id: over.id ?? 't',
  date: '2026-04-01',
  original_amount: over.original_amount ?? -100,
  original_currency: 'EUR',
  description: over.description ?? 'x',
  category: over.category ?? 'Food',
  account_id: over.account_id ?? 'acct-1',
  transaction_id: null,
  transfer_id: over.transfer_id ?? null,
  deleted_at: over.deleted_at ?? null,
  created_at: '2026-04-01',
  updated_at: '2026-04-01',
});

const identity = (t: Transaction) => t.original_amount;

describe('expenseVsIncome', () => {
  it('AC1 — sums expense and income separately, in main currency', () => {
    const input: PieDataInput = {
      txns: [
        txn({ id: 'a', original_amount: -30, category: 'Food' }),
        txn({ id: 'b', original_amount: -70, category: 'Rent' }),
        txn({ id: 'c', original_amount: 250, category: 'Salary' }),
      ],
      transferStatus: new Map(),
      accountFilterActive: false,
      convertSync: identity,
    };
    const r = expenseVsIncome(input);
    expect(r.slices).toEqual([
      { name: 'Expense', value: 100 },
      { name: 'Income', value: 250 },
    ]);
  });

  it('AC2 — excludes paired/orphan transfers when accountFilterActive=false', () => {
    const status: ReadonlyMap<string, TransferStatus['kind']> = new Map([['xfer', 'paired']]);
    const input: PieDataInput = {
      txns: [
        txn({ id: 'xfer', original_amount: -200, transfer_id: 'X' }),
        txn({ id: 'y', original_amount: -50, category: 'Food' }),
      ],
      transferStatus: status,
      accountFilterActive: false,
      convertSync: identity,
    };
    const r = expenseVsIncome(input);
    expect(r.slices).toEqual([{ name: 'Expense', value: 50 }]);
  });

  it('AC2 — keeps transfers when accountFilterActive=true', () => {
    const status: ReadonlyMap<string, TransferStatus['kind']> = new Map([['xfer', 'paired']]);
    const input: PieDataInput = {
      txns: [
        txn({ id: 'xfer', original_amount: -200, transfer_id: 'X' }),
        txn({ id: 'y', original_amount: -50, category: 'Food' }),
      ],
      transferStatus: status,
      accountFilterActive: true,
      convertSync: identity,
    };
    const r = expenseVsIncome(input);
    expect(r.slices).toEqual([{ name: 'Expense', value: 250 }]);
  });

  it('flips ratePending when convertSync returns null', () => {
    const input: PieDataInput = {
      txns: [txn({ original_amount: -10 })],
      transferStatus: new Map(),
      accountFilterActive: false,
      convertSync: () => null,
    };
    expect(expenseVsIncome(input).ratePending).toBe(true);
  });
});

describe('expenseByCategory + incomeByCategory', () => {
  it('expense pie excludes positive amounts; income pie excludes negative', () => {
    const input: PieDataInput = {
      txns: [
        txn({ id: 'a', original_amount: -100, category: 'Food' }),
        txn({ id: 'b', original_amount: -50, category: 'Rent' }),
        txn({ id: 'c', original_amount: 250, category: 'Salary' }),
        txn({ id: 'd', original_amount: 100, category: 'Bonus' }),
      ],
      transferStatus: new Map(),
      accountFilterActive: false,
      convertSync: identity,
    };

    const exp = expenseByCategory(input);
    expect(exp.slices.map((s) => s.name)).toEqual(['Food', 'Rent']);
    expect(exp.slices.map((s) => s.value)).toEqual([100, 50]);

    const inc = incomeByCategory(input);
    expect(inc.slices.map((s) => s.name)).toEqual(['Salary', 'Bonus']);
    expect(inc.slices.map((s) => s.value)).toEqual([250, 100]);
  });

  it('aggregates same-category spending into one slice', () => {
    const input: PieDataInput = {
      txns: [
        txn({ id: 'a', original_amount: -10, category: 'Food' }),
        txn({ id: 'b', original_amount: -20, category: 'Food' }),
      ],
      transferStatus: new Map(),
      accountFilterActive: false,
      convertSync: identity,
    };
    expect(expenseByCategory(input).slices).toEqual([{ name: 'Food', value: 30 }]);
  });
});
