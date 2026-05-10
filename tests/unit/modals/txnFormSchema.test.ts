import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { txnFormSchema } from '@/ui/modals/txnFormSchema';

const valid = {
  date: '2026-04-01',
  original_amount: -100,
  original_currency: 'EUR',
  category: 'Food',
  description: 'lunch',
  account_id: 'acct-1',
  transaction_id: '',
  transfer_id: '',
};

describe('txnFormSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T00:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('accepts a fully populated valid form', () => {
    expect(txnFormSchema.safeParse(valid).success).toBe(true);
  });

  it('AC4 — rejects amount=0', () => {
    const r = txnFormSchema.safeParse({ ...valid, original_amount: 0 });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.message === 'amount cannot be zero')).toBe(true);
    }
  });

  it('AC4 — rejects future date', () => {
    const r = txnFormSchema.safeParse({ ...valid, date: '2030-01-01' });
    expect(r.success).toBe(false);
  });

  it('rejects more than 2 decimal digits', () => {
    expect(txnFormSchema.safeParse({ ...valid, original_amount: 1.234 }).success).toBe(false);
  });

  it('rejects lowercase currency', () => {
    expect(txnFormSchema.safeParse({ ...valid, original_currency: 'eur' }).success).toBe(false);
  });
});
