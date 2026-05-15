import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/transactions/types';
import { pairKey, suggestTransferPairs, type SuggestionTxn } from '@/transfers/suggestions';

function txn(overrides: Partial<Transaction> & { id: string }): Transaction {
  return {
    id: overrides.id,
    date: overrides.date ?? '2026-05-10',
    original_amount: overrides.original_amount ?? 0,
    original_currency: overrides.original_currency ?? 'USD',
    description: overrides.description ?? '',
    category: overrides.category ?? 'General',
    account_id: overrides.account_id ?? 'acct-A',
    transaction_id: overrides.transaction_id ?? null,
    transfer_id: 'transfer_id' in overrides ? (overrides.transfer_id ?? null) : null,
    deleted_at: overrides.deleted_at ?? null,
    created_at: '2026-05-10T12:00:00.000Z',
    updated_at: '2026-05-10T12:00:00.000Z',
  };
}

function stxn(t: Transaction, amountInMain: number, accountName: string): SuggestionTxn {
  return { txn: t, amount_in_main: amountInMain, account_name: accountName };
}

describe('suggestTransferPairs', () => {
  it('AC1 — same-day same-currency same-amount with keyword hint → exactly one High pair', () => {
    const a = txn({ id: 't1', date: '2026-05-08', original_amount: -500, account_id: 'A' });
    const b = txn({
      id: 't2',
      date: '2026-05-08',
      original_amount: 500,
      account_id: 'B',
      description: 'thank you payment',
    });

    const result = suggestTransferPairs({
      txns: [stxn(a, -500, 'Checking'), stxn(b, 500, 'Savings')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].confidence).toBe('High');
    expect(result[0].outflow.id).toBe('t1');
    expect(result[0].inflow.id).toBe('t2');
    expect(result[0].deltaDays).toBe(0);
    expect(result[0].hints.keyword).toBe(true);
  });

  it('AC2a — cross-currency same-day, no description hint → Low', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-08',
      original_amount: -420,
      original_currency: 'USD',
      account_id: 'A',
    });
    const b = txn({
      id: 't2',
      date: '2026-05-08',
      original_amount: 385,
      original_currency: 'EUR',
      account_id: 'B',
    });

    // amount_in_main: outflow main = -420, inflow main = +419.50 → tol = 0.5/420 ≈ 0.00119
    const result = suggestTransferPairs({
      txns: [stxn(a, -420, 'A-name'), stxn(b, 419.5, 'B-name')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].confidence).toBe('Low');
  });

  it('AC2b — cross-currency same-day with keyword hint → Medium', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-08',
      original_amount: -420,
      original_currency: 'USD',
      account_id: 'A',
      description: 'wire',
    });
    const b = txn({
      id: 't2',
      date: '2026-05-08',
      original_amount: 385,
      original_currency: 'EUR',
      account_id: 'B',
    });

    const result = suggestTransferPairs({
      txns: [stxn(a, -420, 'A'), stxn(b, 419.5, 'B')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].confidence).toBe('Medium');
  });

  it('AC3a — txn with non-empty transfer_id is never paired', () => {
    const a = txn({ id: 't1', original_amount: -100, account_id: 'A', transfer_id: 'xfer-1' });
    const b = txn({ id: 't2', original_amount: 100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'B')],
      windowDays: 5,
    });

    expect(result).toEqual([]);
  });

  it('AC3b — soft-deleted txn is never paired', () => {
    const a = txn({
      id: 't1',
      original_amount: -100,
      account_id: 'A',
      deleted_at: '2026-05-09T00:00:00Z',
    });
    const b = txn({ id: 't2', original_amount: 100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'B')],
      windowDays: 5,
    });

    expect(result).toEqual([]);
  });

  it('AC4 — txns on same account never pair', () => {
    const a = txn({ id: 't1', original_amount: -100, account_id: 'A' });
    const b = txn({ id: 't2', original_amount: 100, account_id: 'A' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'A')],
      windowDays: 5,
    });

    expect(result).toEqual([]);
  });

  it('AC5 — same-sign txns never pair', () => {
    const a = txn({ id: 't1', original_amount: -100, account_id: 'A' });
    const b = txn({ id: 't2', original_amount: -100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, -100, 'B')],
      windowDays: 5,
    });

    expect(result).toEqual([]);
  });

  it('AC6 — windowDays = 0 returns empty regardless of input', () => {
    const a = txn({ id: 't1', original_amount: -100, account_id: 'A' });
    const b = txn({ id: 't2', original_amount: 100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'B')],
      windowDays: 0,
    });

    expect(result).toEqual([]);
  });

  it('AC7 — 10k eligible txns with 100 true pairs completes in ≤ 200ms', () => {
    const txns: SuggestionTxn[] = [];
    // 100 true pairs: amounts 1..100
    for (let i = 0; i < 100; i++) {
      const amount = 100 + i;
      const t1 = txn({
        id: `pair-out-${i}`,
        date: '2026-05-10',
        original_amount: -amount,
        account_id: `A${i}`,
      });
      const t2 = txn({
        id: `pair-in-${i}`,
        date: '2026-05-10',
        original_amount: amount,
        account_id: `B${i}`,
      });
      txns.push(stxn(t1, -amount, `A${i}`), stxn(t2, amount, `B${i}`));
    }
    // 9_800 distractors (non-paireable: all positive, all same account, varied amounts)
    for (let i = 0; i < 9800; i++) {
      const distractor = txn({
        id: `noise-${i}`,
        date: '2026-05-10',
        original_amount: 0.01 + i * 0.0001, // tiny positive
        account_id: 'noise-acct',
      });
      txns.push(stxn(distractor, 0.01 + i * 0.0001, 'noise'));
    }

    const t0 = performance.now();
    const result = suggestTransferPairs({ txns, windowDays: 5 });
    const elapsed = performance.now() - t0;

    expect(result.length).toBeGreaterThanOrEqual(100);
    expect(elapsed).toBeLessThanOrEqual(200);
  });

  it('AC8 — a txn appears in multiple candidate pairs when multiple counterparties match', () => {
    const a = txn({ id: 'central', date: '2026-05-10', original_amount: -100, account_id: 'A' });
    const b = txn({ id: 'alt-1', date: '2026-05-10', original_amount: 100, account_id: 'B' });
    const c = txn({ id: 'alt-2', date: '2026-05-10', original_amount: 100, account_id: 'C' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'B'), stxn(c, 100, 'C')],
      windowDays: 5,
    });

    const involvingCentral = result.filter(
      (p) => p.outflow.id === 'central' || p.inflow.id === 'central',
    );
    expect(involvingCentral).toHaveLength(2);
  });

  it('AC9 — last-4-digit hint fires for "to ***1111" against account name "Visa 1111"', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-10',
      original_amount: -100,
      account_id: 'A',
      description: 'to ***1111',
    });
    const b = txn({ id: 't2', date: '2026-05-10', original_amount: 100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'Checking'), stxn(b, 100, 'Visa 1111')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].hints.last4).toBe(true);
  });

  it('AC10 — account-name substring hint is case-insensitive', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-10',
      original_amount: -100,
      account_id: 'A',
      description: '   PAID my VISA CHECKING balance  ',
    });
    const b = txn({ id: 't2', date: '2026-05-10', original_amount: 100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'Cash'), stxn(b, 100, 'Visa Checking')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].hints.accountName).toBe(true);
  });

  it('pairKey is stable regardless of arg order', () => {
    expect(pairKey('a', 'b')).toBe('a|b');
    expect(pairKey('b', 'a')).toBe('a|b');
  });

  it('amount exceeding 1% tolerance is rejected outright', () => {
    const a = txn({ id: 't1', date: '2026-05-10', original_amount: -100, account_id: 'A' });
    const b = txn({ id: 't2', date: '2026-05-10', original_amount: 102, account_id: 'B' });

    // |aMain + bMain| / max = |-100 + 102| / 102 = 0.0196 > 0.01
    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 102, 'B')],
      windowDays: 5,
    });

    expect(result).toEqual([]);
  });

  it('treats transfer_id of empty / whitespace as null', () => {
    const a = txn({ id: 't1', original_amount: -100, account_id: 'A', transfer_id: '   ' });
    const b = txn({ id: 't2', original_amount: 100, account_id: 'B', transfer_id: '' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'B')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
  });

  it('respects date window: Δdays > windowDays rejected', () => {
    const a = txn({ id: 't1', date: '2026-05-01', original_amount: -100, account_id: 'A' });
    const b = txn({ id: 't2', date: '2026-05-10', original_amount: 100, account_id: 'B' });

    const result = suggestTransferPairs({
      txns: [stxn(a, -100, 'A'), stxn(b, 100, 'B')],
      windowDays: 5,
    });

    expect(result).toEqual([]);
  });

  it('promotes to High when same-day, ≤0.1% tolerance, and hint present', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-10',
      original_amount: -1000,
      account_id: 'A',
      description: 'transfer',
    });
    const b = txn({
      id: 't2',
      date: '2026-05-10',
      original_amount: 1000,
      account_id: 'B',
    });

    const result = suggestTransferPairs({
      txns: [stxn(a, -1000, 'A'), stxn(b, 999.9, 'B')],
      windowDays: 5,
    });

    expect(result[0].confidence).toBe('High');
  });

  it('falls to Medium when same-currency but no hint and within 2 days / 0.5%', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-10',
      original_amount: -1000,
      original_currency: 'USD',
      account_id: 'A',
    });
    const b = txn({
      id: 't2',
      date: '2026-05-12',
      original_amount: 1003,
      original_currency: 'USD',
      account_id: 'B',
    });

    const result = suggestTransferPairs({
      txns: [stxn(a, -1000, 'A'), stxn(b, 1003, 'B')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].confidence).toBe('Medium');
  });

  it('falls to Low when nothing better matches', () => {
    const a = txn({
      id: 't1',
      date: '2026-05-10',
      original_amount: -1000,
      original_currency: 'USD',
      account_id: 'A',
    });
    const b = txn({
      id: 't2',
      date: '2026-05-14',
      original_amount: 1009,
      original_currency: 'EUR',
      account_id: 'B',
    });

    // Δdays = 4 (> 2 medium threshold), cross-currency, no hint → Low
    const result = suggestTransferPairs({
      txns: [stxn(a, -1000, 'A'), stxn(b, 1009, 'B')],
      windowDays: 5,
    });

    expect(result).toHaveLength(1);
    expect(result[0].confidence).toBe('Low');
  });

  it('returns empty when fewer than 2 eligible txns', () => {
    const a = txn({ id: 't1', original_amount: -100, account_id: 'A' });
    expect(suggestTransferPairs({ txns: [stxn(a, -100, 'A')], windowDays: 5 })).toEqual([]);
  });

  it('skips zero-magnitude entries cleanly', () => {
    const a = txn({ id: 't1', date: '2026-05-10', original_amount: 0, account_id: 'A' });
    const b = txn({ id: 't2', date: '2026-05-10', original_amount: 0, account_id: 'B' });
    const result = suggestTransferPairs({
      txns: [stxn(a, 0, 'A'), stxn(b, 0, 'B')],
      windowDays: 5,
    });
    expect(result).toEqual([]);
  });
});
