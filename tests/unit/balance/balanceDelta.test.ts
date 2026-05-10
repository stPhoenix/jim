import { describe, expect, it } from 'vitest';
import { priorPeriodOf, pctChange } from '@/balance/balanceDelta';

describe('priorPeriodOf', () => {
  it('returns the immediately prior equally-sized window', () => {
    expect(priorPeriodOf({ from: '2026-01-01', to: '2026-01-31' })).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    });
  });

  it('returns nulls if the range is open-ended', () => {
    expect(priorPeriodOf({ from: null, to: null })).toEqual({ from: null, to: null });
  });
});

describe('pctChange', () => {
  it('returns +25 when prior=800, current=1000', () => {
    expect(pctChange(800, 1000)).toBe(25);
  });

  it('returns null when prior is 0', () => {
    expect(pctChange(0, 100)).toBeNull();
  });

  it('handles negative prior with absolute denominator', () => {
    expect(pctChange(-100, -50)).toBe(50);
  });
});
