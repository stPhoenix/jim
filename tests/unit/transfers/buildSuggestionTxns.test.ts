import { describe, expect, it } from 'vitest';
import type { Account } from '@/accounts/types';
import type { Transaction } from '@/transactions/types';
import { buildSuggestionTxns, type FxCacheReader } from '@/transfers/buildSuggestionTxns';

function txn(over: Partial<Transaction> & { id: string }): Transaction {
  return {
    id: over.id,
    date: over.date ?? '2026-05-10',
    original_amount: over.original_amount ?? -100,
    original_currency: over.original_currency ?? 'USD',
    description: over.description ?? '',
    category: 'X',
    account_id: over.account_id ?? 'A',
    transaction_id: null,
    transfer_id: over.transfer_id ?? null,
    deleted_at: over.deleted_at ?? null,
    created_at: '',
    updated_at: '',
  };
}

function acct(id: string, name: string): Account {
  return {
    id,
    name,
    color: null,
    primary_currency: 'USD',
    archived_at: null,
    created_at: '',
    updated_at: '',
  };
}

class FakeFxCache implements FxCacheReader {
  private readonly rows = new Map<string, { rate: number }>();
  set(date: string, base: string, quote: string, rate: number): void {
    this.rows.set(`${date}|${base}|${quote}`, { rate });
  }
  get(key: { date: string; base: string; quote: string }): { rate: number } | null {
    return this.rows.get(`${key.date}|${key.base}|${key.quote}`) ?? null;
  }
}

describe('buildSuggestionTxns', () => {
  it('returns identity main when txn currency matches main', () => {
    const t = txn({ id: 't1', original_currency: 'USD', original_amount: -50 });
    const result = buildSuggestionTxns({
      txns: [t],
      accounts: [acct('A', 'Checking')],
      fxCache: new FakeFxCache(),
      mainCurrency: 'USD',
    });
    expect(result).toHaveLength(1);
    expect(result[0].amount_in_main).toBe(-50);
    expect(result[0].account_name).toBe('Checking');
  });

  it('applies cached rate when txn currency differs from main', () => {
    const t = txn({
      id: 't1',
      original_currency: 'EUR',
      original_amount: -100,
      date: '2026-05-10',
    });
    const cache = new FakeFxCache();
    cache.set('2026-05-10', 'EUR', 'USD', 1.1);
    const result = buildSuggestionTxns({
      txns: [t],
      accounts: [acct('A', 'Checking')],
      fxCache: cache,
      mainCurrency: 'USD',
    });
    expect(result[0].amount_in_main).toBeCloseTo(-110, 5);
  });

  it('applies inverse rate when only the reverse pair is cached', () => {
    const t = txn({
      id: 't1',
      original_currency: 'EUR',
      original_amount: -100,
      date: '2026-05-10',
    });
    const cache = new FakeFxCache();
    cache.set('2026-05-10', 'USD', 'EUR', 0.9091); // USD->EUR = 0.9091 → EUR->USD ≈ 1.1
    const result = buildSuggestionTxns({
      txns: [t],
      accounts: [acct('A', 'Checking')],
      fxCache: cache,
      mainCurrency: 'USD',
    });
    expect(result[0].amount_in_main).toBeCloseTo(-100 / 0.9091, 3);
  });

  it('drops txns when no FX rate is reachable from cache (NFR-TS-SEC-01)', () => {
    const t = txn({
      id: 't1',
      original_currency: 'EUR',
      original_amount: -100,
      date: '2026-05-10',
    });
    const result = buildSuggestionTxns({
      txns: [t],
      accounts: [acct('A', 'Checking')],
      fxCache: new FakeFxCache(),
      mainCurrency: 'USD',
    });
    expect(result).toEqual([]);
  });

  it('drops txns when account is missing', () => {
    const t = txn({ id: 't1', account_id: 'ghost' });
    const result = buildSuggestionTxns({
      txns: [t],
      accounts: [acct('A', 'Checking')],
      fxCache: new FakeFxCache(),
      mainCurrency: 'USD',
    });
    expect(result).toEqual([]);
  });
});
