import { describe, expect, it } from 'vitest';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import {
  orderCandidates,
  SUGGESTED_TRANSFERS_EMPTY_HINT,
} from '@/ui/widgets/SuggestedTransfersPanel';

function makePair(
  pairKey: string,
  confidence: ConfidenceBucket,
  outflowDate: string,
  inflowDate: string,
  magnitudeMain: number,
): CandidatePair {
  return {
    pairKey,
    outflow: {
      id: `out-${pairKey}`,
      date: outflowDate,
      original_amount: -magnitudeMain,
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
      date: inflowDate,
      original_amount: magnitudeMain,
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
    outflowAmountMain: -magnitudeMain,
    inflowAmountMain: magnitudeMain,
    outflowAccountName: 'A',
    inflowAccountName: 'B',
    deltaDays: 0,
    amountTolerance: 0,
    confidence,
    hints: { keyword: false, accountName: false, last4: false },
  };
}

describe('orderCandidates', () => {
  it('FR-TS-14: sorts High → Medium → Low first', () => {
    const a = makePair('a', 'Low', '2026-05-10', '2026-05-10', 100);
    const b = makePair('b', 'High', '2026-05-10', '2026-05-10', 100);
    const c = makePair('c', 'Medium', '2026-05-10', '2026-05-10', 100);
    const sorted = [a, b, c].sort(orderCandidates);
    expect(sorted.map((p) => p.confidence)).toEqual(['High', 'Medium', 'Low']);
  });

  it('FR-TS-14: within same confidence, ascending earlier-half date', () => {
    const a = makePair('a', 'High', '2026-05-12', '2026-05-12', 100);
    const b = makePair('b', 'High', '2026-05-10', '2026-05-10', 100);
    const sorted = [a, b].sort(orderCandidates);
    expect(sorted.map((p) => p.pairKey)).toEqual(['b', 'a']);
  });

  it('FR-TS-14: within same confidence and date, ascending amount_in_main magnitude', () => {
    const a = makePair('a', 'High', '2026-05-10', '2026-05-10', 500);
    const b = makePair('b', 'High', '2026-05-10', '2026-05-10', 100);
    const sorted = [a, b].sort(orderCandidates);
    expect(sorted.map((p) => p.pairKey)).toEqual(['b', 'a']);
  });

  it('uses the earlier of outflow/inflow date for the date key', () => {
    const a = makePair('a', 'High', '2026-05-12', '2026-05-08', 100);
    const b = makePair('b', 'High', '2026-05-10', '2026-05-10', 100);
    const sorted = [a, b].sort(orderCandidates);
    expect(sorted.map((p) => p.pairKey)).toEqual(['a', 'b']);
  });
});

describe('SUGGESTED_TRANSFERS_EMPTY_HINT', () => {
  it('matches FR-TS-17 verbatim', () => {
    expect(SUGGESTED_TRANSFERS_EMPTY_HINT).toBe(
      'No transfer suggestions. Increase the suggestion window in settings if you expect more.',
    );
  });
});
