import { describe, expect, it } from 'vitest';
import { computeBalance, computeAggregateBalance } from '@/balance';
import type { OpeningBalance } from '@/openingBalances/types';
import type { Transaction } from '@/transactions/types';

const makeTxn = (over: Partial<Transaction>): Transaction => ({
  id: over.id ?? 't',
  date: over.date ?? '2026-01-15',
  original_amount: over.original_amount ?? -30,
  original_currency: over.original_currency ?? 'USD',
  description: 'x',
  category: 'Food',
  account_id: over.account_id ?? 'acct-1',
  transaction_id: null,
  transfer_id: null,
  deleted_at: over.deleted_at ?? null,
  created_at: '2026-01-15',
  updated_at: '2026-01-15',
});

const makeOb = (over: Partial<OpeningBalance>): OpeningBalance => ({
  id: over.id ?? 'ob',
  account_id: over.account_id ?? 'acct-1',
  date: over.date ?? '2026-01-01',
  amount: over.amount ?? 100,
  currency: over.currency ?? 'USD',
  note: null,
});

const identity = async (a: number) => a;

describe('computeBalance', () => {
  it('AC1 — opening 100 USD + txn -30 USD = 70 USD', async () => {
    const result = await computeBalance({
      accountId: 'acct-1',
      asOf: '2026-01-31',
      mainCurrency: 'USD',
      openingBalances: [makeOb({})],
      txns: [makeTxn({})],
      convert: identity,
    });
    expect(result).toEqual({ balance: 70, ratePending: false });
  });

  it('AC2 — converts each row using the row date rate (not asOf)', async () => {
    const convert = async (amount: number, currency: string, date: string) =>
      currency === 'USD' ? amount * (date === '2026-01-15' ? 0.9 : 1) : amount;
    const result = await computeBalance({
      accountId: 'acct-1',
      asOf: '2026-01-31',
      mainCurrency: 'EUR',
      openingBalances: [makeOb({ currency: 'EUR', amount: 100 })],
      txns: [makeTxn({ original_amount: -30, original_currency: 'USD', date: '2026-01-15' })],
      convert,
    });
    expect(result.balance).toBeCloseTo(100 + -30 * 0.9, 5);
  });

  it('AC3 — pending convert flips ratePending and excludes the row', async () => {
    const convert = async (amount: number, currency: string) =>
      currency === 'USD' ? null : amount;
    const result = await computeBalance({
      accountId: 'acct-1',
      asOf: '2026-01-31',
      mainCurrency: 'EUR',
      openingBalances: [makeOb({ currency: 'EUR', amount: 100 })],
      txns: [makeTxn({})],
      convert,
    });
    expect(result.balance).toBe(100);
    expect(result.ratePending).toBe(true);
  });

  it('AC4 — soft-deleted txns are excluded', async () => {
    const result = await computeBalance({
      accountId: 'acct-1',
      asOf: '2026-01-31',
      mainCurrency: 'USD',
      openingBalances: [makeOb({})],
      txns: [makeTxn({ deleted_at: '2026-01-20' })],
      convert: identity,
    });
    expect(result.balance).toBe(100);
  });

  it('excludes openings and txns dated after asOf', async () => {
    const result = await computeBalance({
      accountId: 'acct-1',
      asOf: '2026-01-10',
      mainCurrency: 'USD',
      openingBalances: [
        makeOb({ date: '2026-01-01' }),
        makeOb({ id: 'ob-2', date: '2026-01-15', amount: 50 }),
      ],
      txns: [makeTxn({ date: '2026-01-15' })],
      convert: identity,
    });
    expect(result.balance).toBe(100);
  });

  it('AC5 — aggregate sums only non-archived accounts', async () => {
    const result = await computeAggregateBalance({
      asOf: '2026-01-31',
      mainCurrency: 'USD',
      openingBalances: [
        makeOb({ id: 'ob-A', account_id: 'A', amount: 100 }),
        makeOb({ id: 'ob-B', account_id: 'B', amount: 200 }),
      ],
      txns: [makeTxn({ account_id: 'A' }), makeTxn({ id: 't-2', account_id: 'B' })],
      nonArchivedAccountIds: new Set(['A']),
      convert: identity,
    });
    expect(result.balance).toBe(70); // only A counted
  });
});
