import { describe, expect, it } from 'vitest';
import { formatAmount, formatDate } from '@/format';

describe('formatAmount', () => {
  it('AC1 — formatAmount(1234.5, "USD") returns "$1,234.50" under en-US', () => {
    expect(formatAmount(1234.5, 'USD', { locale: 'en-US' })).toBe('$1,234.50');
  });

  it('AC2 — formatAmount(-12.3, "EUR") returns "-€12.30" under en-US', () => {
    expect(formatAmount(-12.3, 'EUR', { locale: 'en-US' })).toBe('-€12.30');
  });

  it('AC3 — formatAmount(1234.5, "EUR", de-DE) returns "1.234,50 €"', () => {
    const out = formatAmount(1234.5, 'EUR', { locale: 'de-DE' });
    // Some Node ICU builds use a regular space, others NBSP. Normalise.
    expect(out.replace(/\s/g, ' ')).toBe('1.234,50 €');
  });
});

describe('formatDate', () => {
  it('AC4 — formatDate("2026-05-08", "short", en-US) returns 5/8/2026', () => {
    expect(formatDate('2026-05-08', 'short', { locale: 'en-US' })).toBe('5/8/2026');
  });

  it('formatDate falls back to date-fns when no locale resolved', () => {
    expect(formatDate('2026-05-08', 'short')).toMatch(/2026/);
  });

  it('echoes the input on invalid date', () => {
    expect(formatDate('not-a-date', 'short', { locale: 'en-US' })).toBe('not-a-date');
  });
});
