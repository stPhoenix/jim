import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateCsvRows } from '@/csv/validate';

const valid = (overrides: Record<string, string> = {}) => ({
  date: '2026-04-01',
  amount: '-100',
  currency: 'EUR',
  category: 'X',
  description: 'desc',
  account: 'Acct',
  transaction_id: '',
  transfer_id: '',
  ...overrides,
});

describe('validateCsvRows', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T00:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns Ok with normalized rows when every row is valid', () => {
    const result = validateCsvRows([valid(), valid({ amount: '50' })]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(2);
      expect(result.value[0]!.amount).toBe(-100);
      expect(result.value[1]!.amount).toBe(50);
    }
  });

  it('returns Err with row index + field + reason for one invalid row (AC9)', () => {
    const rows = [valid(), valid({ amount: '0' }), valid()];

    const result = validateCsvRows(rows);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      const nonZero = result.error.errors.find((e) => e.reason === 'non-zero');
      expect(nonZero).toEqual({ row: 2, field: 'amount', reason: 'non-zero' });
      expect(result.error.errors).toHaveLength(1);
    }
  });

  it('does not return any normalized rows when any row fails (atomic reject — FR-IMPORT-04)', () => {
    const result = validateCsvRows([valid(), valid({ currency: 'usd' })]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.errors[0]).toMatchObject({ row: 2, field: 'currency' });
      // No "value" field exists on Err.
      expect((result as { value?: unknown }).value).toBeUndefined();
    }
  });

  it('reports each issue separately for a single bad row', () => {
    const result = validateCsvRows([valid({ amount: '0', currency: 'usd', category: '' })]);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      const fields = result.error.errors.map((e) => e.field);
      expect(fields).toEqual(expect.arrayContaining(['amount', 'currency', 'category']));
      expect(result.error.errors.every((e) => e.row === 1)).toBe(true);
    }
  });
});
