import { describe, expect, it } from 'vitest';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import {
  ALTERNATES_EMPTY_HINT,
  byConfidenceThenDelta,
} from '@/ui/widgets/SuggestedTransfersAlternates';

function pair(pairKey: string, confidence: ConfidenceBucket, deltaDays: number): CandidatePair {
  return {
    pairKey,
    outflow: {
      id: `out-${pairKey}`,
      date: '2026-05-08',
      original_amount: -100,
      original_currency: 'USD',
      description: '',
      category: 'X',
      account_id: 'A',
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    inflow: {
      id: `in-${pairKey}`,
      date: '2026-05-08',
      original_amount: 100,
      original_currency: 'USD',
      description: '',
      category: 'X',
      account_id: 'B',
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    outflowAmountMain: -100,
    inflowAmountMain: 100,
    outflowAccountName: 'A',
    inflowAccountName: 'B',
    deltaDays,
    amountTolerance: 0,
    confidence,
    hints: { keyword: false, accountName: false, last4: false },
  };
}

describe('byConfidenceThenDelta', () => {
  it('AC1: sorts High before Medium before Low', () => {
    const sorted = [pair('c', 'Low', 0), pair('b', 'High', 5), pair('a', 'Medium', 2)].sort(
      byConfidenceThenDelta,
    );
    expect(sorted.map((p) => p.confidence)).toEqual(['High', 'Medium', 'Low']);
  });

  it('AC1: within same confidence, ascending Δdays', () => {
    const sorted = [pair('a', 'Medium', 5), pair('b', 'Medium', 1), pair('c', 'Medium', 3)].sort(
      byConfidenceThenDelta,
    );
    expect(sorted.map((p) => p.deltaDays)).toEqual([1, 3, 5]);
  });
});

describe('ALTERNATES_EMPTY_HINT', () => {
  it('matches feature.md verbatim', () => {
    expect(ALTERNATES_EMPTY_HINT).toBe('No other candidates for this transaction.');
  });
});
