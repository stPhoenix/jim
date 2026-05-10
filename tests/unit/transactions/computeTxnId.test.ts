import { describe, expect, it } from 'vitest';
import { computeTxnId } from '@/transactions/computeTxnId';

const base = {
  date: '2026-04-01',
  original_amount: -1234.56,
  original_currency: 'EUR',
  description: 'April rent',
  account_id: 'acct-1',
};

describe('computeTxnId', () => {
  it('is deterministic for the same input', () => {
    expect(computeTxnId(base)).toBe(computeTxnId(base));
  });

  it('differs when any keyed field changes', () => {
    const a = computeTxnId(base);
    expect(computeTxnId({ ...base, date: '2026-04-02' })).not.toBe(a);
    expect(computeTxnId({ ...base, original_amount: -1234.57 })).not.toBe(a);
    expect(computeTxnId({ ...base, original_currency: 'USD' })).not.toBe(a);
    expect(computeTxnId({ ...base, description: 'Other' })).not.toBe(a);
    expect(computeTxnId({ ...base, account_id: 'acct-2' })).not.toBe(a);
  });

  it('normalizes leading/trailing whitespace in description', () => {
    expect(computeTxnId({ ...base, description: '  April rent  ' })).toBe(computeTxnId(base));
  });

  it('produces a 16-char hex string', () => {
    expect(computeTxnId(base)).toMatch(/^[0-9a-f]{16}$/);
  });
});
