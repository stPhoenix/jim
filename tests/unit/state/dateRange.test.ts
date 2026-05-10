import { describe, expect, it } from 'vitest';
import { resolveDateRange } from '@/state/dateRange';

const today = new Date('2026-05-10T00:00:00.000Z');

describe('resolveDateRange', () => {
  it('this-month → start/end of current month', () => {
    expect(resolveDateRange({ preset: 'this-month' }, today)).toEqual({
      from: '2026-05-01',
      to: '2026-05-31',
    });
  });

  it('last-month → start/end of previous month', () => {
    expect(resolveDateRange({ preset: 'last-month' }, today)).toEqual({
      from: '2026-04-01',
      to: '2026-04-30',
    });
  });

  it('ytd → Jan 1 → today', () => {
    expect(resolveDateRange({ preset: 'ytd' }, today)).toEqual({
      from: '2026-01-01',
      to: '2026-05-10',
    });
  });

  it('last-12-months → today minus 1 year → today', () => {
    expect(resolveDateRange({ preset: 'last-12-months' }, today)).toEqual({
      from: '2025-05-10',
      to: '2026-05-10',
    });
  });

  it('all-time → both null', () => {
    expect(resolveDateRange({ preset: 'all-time' }, today)).toEqual({ from: null, to: null });
  });

  it('custom → echoes from/to', () => {
    expect(
      resolveDateRange({ preset: 'custom', from: '2026-02-01', to: '2026-02-28' }, today),
    ).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
});
