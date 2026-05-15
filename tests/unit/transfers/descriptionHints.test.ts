import { describe, expect, it } from 'vitest';
import { anyHint, computeHintSignals } from '@/transfers/descriptionHints';

describe('computeHintSignals', () => {
  it('detects keyword "payment" in either description', () => {
    const signals = computeHintSignals(
      { description: 'thank you PAYMENT', counterpartyAccountName: 'Checking' },
      { description: 'random note', counterpartyAccountName: 'Savings' },
    );

    expect(signals.keyword).toBe(true);
  });

  it('detects keyword case-insensitively only on word boundary', () => {
    const signals = computeHintSignals(
      { description: 'unrelatedwiretransfer text', counterpartyAccountName: 'A' },
      { description: 'unrelated text', counterpartyAccountName: 'B' },
    );

    expect(signals.keyword).toBe(false);
  });

  it('matches "thank u" with space-separated word boundary', () => {
    const signals = computeHintSignals(
      { description: 'thank u', counterpartyAccountName: 'A' },
      { description: 'x', counterpartyAccountName: 'B' },
    );

    expect(signals.keyword).toBe(true);
  });

  it('detects account-name substring case-insensitively', () => {
    const signals = computeHintSignals(
      { description: 'transferred to my visa checking', counterpartyAccountName: 'Visa Checking' },
      { description: 'inflow', counterpartyAccountName: 'Cash' },
    );

    expect(signals.accountName).toBe(true);
  });

  it('skips empty account-name substring', () => {
    const signals = computeHintSignals(
      { description: 'plain text', counterpartyAccountName: '' },
      { description: 'plain text', counterpartyAccountName: '' },
    );

    expect(signals.accountName).toBe(false);
  });

  it('detects last-4-digit hint via word-boundary regex against counterparty account', () => {
    // Side "a" carries the digit-bearing description; its counterparty account (= other txn's account
    // name from the caller's perspective) is "Visa 1111", which contains the captured "1111".
    const signals = computeHintSignals(
      { description: 'to ***1111', counterpartyAccountName: 'Visa 1111' },
      { description: 'inflow', counterpartyAccountName: 'Checking' },
    );

    expect(signals.last4).toBe(true);
  });

  it('returns no last4 hint when digits do not appear in counterparty account name', () => {
    const signals = computeHintSignals(
      { description: 'reference 2222', counterpartyAccountName: 'Visa 1111' },
      { description: 'inflow', counterpartyAccountName: 'Checking' },
    );

    expect(signals.last4).toBe(false);
  });

  it('handles fully blank descriptions without throwing', () => {
    const signals = computeHintSignals(
      { description: '   ', counterpartyAccountName: 'A' },
      { description: '', counterpartyAccountName: 'B' },
    );

    expect(signals).toEqual({ keyword: false, accountName: false, last4: false });
  });

  it('anyHint reports true when any signal flags', () => {
    expect(anyHint({ keyword: true, accountName: false, last4: false })).toBe(true);
    expect(anyHint({ keyword: false, accountName: true, last4: false })).toBe(true);
    expect(anyHint({ keyword: false, accountName: false, last4: true })).toBe(true);
    expect(anyHint({ keyword: false, accountName: false, last4: false })).toBe(false);
  });
});
