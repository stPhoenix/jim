import { describe, expect, it } from 'vitest';
import { classifyTransfers } from '@/transfers/classifyTransfers';
import type { Transaction } from '@/transactions/types';

const baseTxn = (overrides: Partial<Transaction>): Transaction => ({
  id: overrides.id ?? 'tx-1',
  date: overrides.date ?? '2026-05-10',
  original_amount: overrides.original_amount ?? -100,
  original_currency: overrides.original_currency ?? 'EUR',
  description: overrides.description ?? 'transfer',
  category: overrides.category ?? 'Transfer',
  account_id: overrides.account_id ?? 'acct-A',
  transaction_id: overrides.transaction_id ?? null,
  transfer_id: 'transfer_id' in overrides ? (overrides.transfer_id ?? null) : 'xfer-1',
  deleted_at: overrides.deleted_at ?? null,
  created_at: '2026-05-10T12:00:00.000Z',
  updated_at: '2026-05-10T12:00:00.000Z',
});

const identityConvert = async (amount: number) => amount;

describe('classifyTransfers', () => {
  it('AC1 — paired when 2 halves on different accounts with opposite signs and matching amounts', async () => {
    const txns = [
      baseTxn({ id: 'a', account_id: 'A', original_amount: -100 }),
      baseTxn({ id: 'b', account_id: 'B', original_amount: 100 }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    expect(result.get('xfer-1')?.kind).toBe('paired');
  });

  it('AC2 — same account → invalid: same-account', async () => {
    const txns = [
      baseTxn({ id: 'a', account_id: 'A', original_amount: -100 }),
      baseTxn({ id: 'b', account_id: 'A', original_amount: 100 }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    const s = result.get('xfer-1');
    expect(s?.kind).toBe('invalid');
    if (s?.kind === 'invalid') expect(s.reasons).toContain('same-account');
  });

  it('AC3 — same sign → invalid: same-sign', async () => {
    const txns = [
      baseTxn({ id: 'a', account_id: 'A', original_amount: -100 }),
      baseTxn({ id: 'b', account_id: 'B', original_amount: -100 }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    const s = result.get('xfer-1');
    expect(s?.kind).toBe('invalid');
    if (s?.kind === 'invalid') expect(s.reasons).toContain('same-sign');
  });

  it('AC4 — amount delta > 1% → invalid: amount-mismatch', async () => {
    const txns = [
      baseTxn({ id: 'a', account_id: 'A', original_amount: -100 }),
      baseTxn({ id: 'b', account_id: 'B', original_amount: 102 }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    const s = result.get('xfer-1');
    expect(s?.kind).toBe('invalid');
    if (s?.kind === 'invalid') expect(s.reasons).toContain('amount-mismatch');
  });

  it('AC5 — date gap > 7 days → invalid: date-gap', async () => {
    const txns = [
      baseTxn({ id: 'a', account_id: 'A', original_amount: -100, date: '2026-05-01' }),
      baseTxn({ id: 'b', account_id: 'B', original_amount: 100, date: '2026-05-10' }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    const s = result.get('xfer-1');
    expect(s?.kind).toBe('invalid');
    if (s?.kind === 'invalid') expect(s.reasons).toContain('date-gap');
  });

  it('AC6 — single txn with transfer_id → orphan', async () => {
    const txns = [baseTxn({ id: 'a', transfer_id: 'lonely' })];
    const result = await classifyTransfers(txns, identityConvert);
    expect(result.get('lonely')?.kind).toBe('orphan');
  });

  it('AC7 — three halves → invalid: pair-cardinality', async () => {
    const txns = [
      baseTxn({ id: 'a', transfer_id: 'triplet' }),
      baseTxn({ id: 'b', transfer_id: 'triplet' }),
      baseTxn({ id: 'c', transfer_id: 'triplet' }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    const s = result.get('triplet');
    expect(s?.kind).toBe('invalid');
    if (s?.kind === 'invalid') expect(s.reasons).toEqual(['pair-cardinality']);
  });

  it('skips deleted txns', async () => {
    const txns = [
      baseTxn({ id: 'a', original_amount: -100, deleted_at: '2026-05-09T00:00:00Z' }),
      baseTxn({ id: 'b', account_id: 'B', original_amount: 100 }),
    ];
    const result = await classifyTransfers(txns, identityConvert);
    expect(result.get('xfer-1')?.kind).toBe('orphan');
  });

  it('skips txns with empty / null transfer_id', async () => {
    const txns = [baseTxn({ id: 'a', transfer_id: null })];
    const result = await classifyTransfers(txns, identityConvert);
    expect(result.size).toBe(0);
  });

  it('uses convert for amount-in-main comparison (cross-currency pair)', async () => {
    const txns = [
      baseTxn({ id: 'a', account_id: 'A', original_amount: -100, original_currency: 'USD' }),
      baseTxn({ id: 'b', account_id: 'B', original_amount: 92, original_currency: 'EUR' }),
    ];
    const convert = async (amount: number, currency: string) =>
      currency === 'USD' ? amount * 0.92 : amount;

    const result = await classifyTransfers(txns, convert);
    expect(result.get('xfer-1')?.kind).toBe('paired');
  });
});
