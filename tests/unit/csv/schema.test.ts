import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { csvRowSchema } from '@/csv/schema';

const validRow = {
  date: '2026-04-01',
  amount: '-1234.56',
  currency: 'EUR',
  category: 'Housing',
  description: 'April rent',
  account: 'Checking',
  transaction_id: '',
  transfer_id: '',
};

describe('csvRowSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T00:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('parses a fully populated valid row (AC1 sample)', () => {
    const result = csvRowSchema.safeParse(validRow);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        date: '2026-04-01',
        amount: -1234.56,
        currency: 'EUR',
        category: 'Housing',
        description: 'April rent',
        account: 'Checking',
        transaction_id: '',
        transfer_id: '',
      });
    }
  });

  it('rejects an invalid date 2026-13-99 with reason "invalid date" (AC2)', () => {
    const result = csvRowSchema.safeParse({ ...validRow, date: '2026-13-99' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const dateIssues = result.error.issues.filter((i) => i.path[0] === 'date');
      expect(dateIssues.some((i) => i.message === 'invalid date')).toBe(true);
    }
  });

  it('rejects a future date with reason "not in future" (AC3)', () => {
    const result = csvRowSchema.safeParse({ ...validRow, date: '2030-01-01' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === 'not in future')).toBe(true);
    }
  });

  it('rejects amount=0 with reason "non-zero" (AC4)', () => {
    const result = csvRowSchema.safeParse({ ...validRow, amount: '0' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === 'non-zero')).toBe(true);
    }
  });

  it('rejects currency=usd with reason "ISO 4217 uppercase" (AC5)', () => {
    const result = csvRowSchema.safeParse({ ...validRow, currency: 'usd' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === 'ISO 4217 uppercase')).toBe(true);
    }
  });

  it('rejects amount with thousands separator (AC6)', () => {
    const result = csvRowSchema.safeParse({ ...validRow, amount: '1,234.56' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === 'thousands separator forbidden')).toBe(
        true,
      );
    }
  });

  it('rejects empty category with reason "category non-empty" (AC7)', () => {
    const result = csvRowSchema.safeParse({ ...validRow, category: '   ' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === 'category non-empty')).toBe(true);
    }
  });

  it('AC8 — empty optional transaction_id parses to "", non-empty trimmed', () => {
    const empty = csvRowSchema.safeParse({ ...validRow, transaction_id: '   ' });
    expect(empty.success).toBe(true);
    if (empty.success) expect(empty.data.transaction_id).toBe('');

    const filled = csvRowSchema.safeParse({ ...validRow, transaction_id: '  abc-1  ' });
    expect(filled.success).toBe(true);
    if (filled.success) expect(filled.data.transaction_id).toBe('abc-1');
  });

  it('rejects amount with > 2 fractional digits as invalid decimal', () => {
    const result = csvRowSchema.safeParse({ ...validRow, amount: '1.234' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message === 'invalid decimal')).toBe(true);
    }
  });
});
