import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CandidatePair } from '@/transfers/suggestions';
import {
  DEFAULT_TRANSFER_SUGGESTIONS_STATE,
  selectAlternates,
  selectVisibleCandidates,
  setTransferSuggestionsRunner,
  useTransferSuggestionsStore,
  type TransferSuggestionsState,
} from '@/state/transferSuggestionsStore';

function candidate(
  pairKey: string,
  confidence: CandidatePair['confidence'] = 'Low',
): CandidatePair {
  return {
    pairKey,
    outflow: {
      id: 'out-' + pairKey,
      date: '2026-05-10',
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
      id: 'in-' + pairKey,
      date: '2026-05-10',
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
    deltaDays: 0,
    amountTolerance: 0,
    confidence,
    hints: { keyword: false, accountName: false, last4: false },
  };
}

beforeEach(() => {
  useTransferSuggestionsStore.setState({ ...DEFAULT_TRANSFER_SUGGESTIONS_STATE });
});

afterEach(() => {
  setTransferSuggestionsRunner(null);
});

describe('useTransferSuggestionsStore', () => {
  it('defaults to empty candidate list and empty skip set', () => {
    const s = useTransferSuggestionsStore.getState();
    expect(s.candidates).toEqual([]);
    expect(s.sessionSkips.size).toBe(0);
    expect(s.lastRecomputeMs).toBe(0);
  });

  it('setCandidates writes both the list and the elapsedMs reading', () => {
    const cands = [candidate('a|b'), candidate('c|d')];
    useTransferSuggestionsStore.getState().setCandidates(cands, 42);
    const s = useTransferSuggestionsStore.getState();
    expect(s.candidates).toEqual(cands);
    expect(s.lastRecomputeMs).toBe(42);
    expect(s.lastRecomputeAt).toBeGreaterThan(0);
  });

  it('addSkip filters the pair out of selectVisibleCandidates', () => {
    const cands = [candidate('a|b'), candidate('c|d')];
    useTransferSuggestionsStore.getState().setCandidates(cands, 1);
    useTransferSuggestionsStore.getState().addSkip('a|b');

    const visible = selectVisibleCandidates(useTransferSuggestionsStore.getState());
    expect(visible).toHaveLength(1);
    expect(visible[0].pairKey).toBe('c|d');
  });

  it('addSkip keeps skipped pair in `candidates` so future recomputes can refresh', () => {
    useTransferSuggestionsStore.getState().setCandidates([candidate('a|b')], 1);
    useTransferSuggestionsStore.getState().addSkip('a|b');

    expect(useTransferSuggestionsStore.getState().candidates).toHaveLength(1);
    expect(useTransferSuggestionsStore.getState().sessionSkips.has('a|b')).toBe(true);
  });

  it('clearSkips drops every skip', () => {
    useTransferSuggestionsStore.getState().addSkip('a|b');
    useTransferSuggestionsStore.getState().addSkip('c|d');
    useTransferSuggestionsStore.getState().clearSkips();
    expect(useTransferSuggestionsStore.getState().sessionSkips.size).toBe(0);
  });

  it('forgetPair removes the pair from candidates', () => {
    useTransferSuggestionsStore.getState().setCandidates([candidate('a|b'), candidate('c|d')], 1);
    useTransferSuggestionsStore.getState().forgetPair('a|b');
    expect(useTransferSuggestionsStore.getState().candidates).toHaveLength(1);
    expect(useTransferSuggestionsStore.getState().candidates[0].pairKey).toBe('c|d');
  });

  it('requestRecompute invokes the registered runner', () => {
    const runner = vi.fn();
    setTransferSuggestionsRunner(runner);
    useTransferSuggestionsStore.getState().requestRecompute();
    expect(runner).toHaveBeenCalledTimes(1);
  });

  it('requestRecompute is a noop when no runner is registered (FR-TS-23 / FR-TS-21 isolation)', () => {
    setTransferSuggestionsRunner(null);
    expect(() => useTransferSuggestionsStore.getState().requestRecompute()).not.toThrow();
  });

  it('AC13: candidates subscriber re-renders on candidate change but not on skip-only mutation', () => {
    const candsListener = vi.fn();
    const elapsedListener = vi.fn();
    const unsubCands = useTransferSuggestionsStore.subscribe(
      (state, prev) => state.candidates !== prev.candidates && candsListener(),
    );
    const unsubElapsed = useTransferSuggestionsStore.subscribe(
      (state, prev) => state.lastRecomputeMs !== prev.lastRecomputeMs && elapsedListener(),
    );

    useTransferSuggestionsStore.getState().addSkip('a|b');
    expect(candsListener).not.toHaveBeenCalled();
    expect(elapsedListener).not.toHaveBeenCalled();

    useTransferSuggestionsStore.getState().setCandidates([candidate('x|y')], 7);
    expect(candsListener).toHaveBeenCalledTimes(1);
    expect(elapsedListener).toHaveBeenCalledTimes(1);

    unsubCands();
    unsubElapsed();
  });
});

function pairWith(
  outflowId: string,
  inflowId: string,
  confidence: CandidatePair['confidence'] = 'Low',
): CandidatePair {
  const base = candidate(`${outflowId}|${inflowId}`, confidence);
  return {
    ...base,
    outflow: { ...base.outflow, id: outflowId },
    inflow: { ...base.inflow, id: inflowId },
  };
}

describe('focused-pair actions (F06)', () => {
  it('setFocusedPair / toggleFocusedPair manage the focused key', () => {
    useTransferSuggestionsStore.getState().setFocusedPair('a|b');
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBe('a|b');
    useTransferSuggestionsStore.getState().toggleFocusedPair('a|b');
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBeNull();
    useTransferSuggestionsStore.getState().toggleFocusedPair('a|b');
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBe('a|b');
    useTransferSuggestionsStore.getState().toggleFocusedPair('c|d');
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBe('c|d');
  });

  it('setCandidates clears focusedPairKey when the focused pair vanishes', () => {
    useTransferSuggestionsStore.getState().setCandidates([pairWith('a', 'b')], 1);
    useTransferSuggestionsStore.getState().setFocusedPair('a|b');
    useTransferSuggestionsStore.getState().setCandidates([pairWith('c', 'd')], 1);
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBeNull();
  });

  it('setCandidates retains focusedPairKey when the focused pair persists', () => {
    const pairAB = pairWith('a', 'b');
    useTransferSuggestionsStore.getState().setCandidates([pairAB], 1);
    useTransferSuggestionsStore.getState().setFocusedPair(pairAB.pairKey);
    useTransferSuggestionsStore.getState().setCandidates([pairAB, pairWith('a', 'c')], 1);
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBe(pairAB.pairKey);
  });

  it('forgetPair clears focusedPairKey when it targets the focused pair', () => {
    useTransferSuggestionsStore.getState().setCandidates([pairWith('a', 'b')], 1);
    useTransferSuggestionsStore.getState().setFocusedPair('a|b');
    useTransferSuggestionsStore.getState().forgetPair('a|b');
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBeNull();
    expect(useTransferSuggestionsStore.getState().candidates).toEqual([]);
  });

  it('addSkip clears focusedPairKey when it targets the focused pair', () => {
    useTransferSuggestionsStore.getState().setCandidates([pairWith('a', 'b')], 1);
    useTransferSuggestionsStore.getState().setFocusedPair('a|b');
    useTransferSuggestionsStore.getState().addSkip('a|b');
    expect(useTransferSuggestionsStore.getState().focusedPairKey).toBeNull();
  });
});

describe('selectAlternates (F06)', () => {
  it('AC1: returns every pair that shares either txn with the focused pair', () => {
    const focused = pairWith('a', 'b', 'High');
    const altC = pairWith('a', 'c', 'Medium');
    const altD = pairWith('d', 'b', 'Low');
    const unrelated = pairWith('x', 'y', 'High');
    useTransferSuggestionsStore.getState().setCandidates([focused, altC, altD, unrelated], 1);
    useTransferSuggestionsStore.getState().setFocusedPair(focused.pairKey);

    const alts = selectAlternates(useTransferSuggestionsStore.getState());
    const altKeys = alts.map((p) => p.pairKey).sort();
    expect(altKeys).toEqual([altC.pairKey, altD.pairKey].sort());
  });

  it('AC4: returns empty when the focused pair is the only candidate that touches its txns', () => {
    const focused = pairWith('a', 'b', 'High');
    useTransferSuggestionsStore.getState().setCandidates([focused], 1);
    useTransferSuggestionsStore.getState().setFocusedPair(focused.pairKey);
    expect(selectAlternates(useTransferSuggestionsStore.getState())).toEqual([]);
  });

  it('returns empty when no pair is focused', () => {
    useTransferSuggestionsStore.getState().setCandidates([pairWith('a', 'b')], 1);
    expect(selectAlternates(useTransferSuggestionsStore.getState())).toEqual([]);
  });

  it('excludes skipped alternates', () => {
    const focused = pairWith('a', 'b', 'High');
    const altC = pairWith('a', 'c', 'Medium');
    useTransferSuggestionsStore.getState().setCandidates([focused, altC], 1);
    useTransferSuggestionsStore.getState().setFocusedPair(focused.pairKey);
    useTransferSuggestionsStore.getState().addSkip(altC.pairKey);
    expect(selectAlternates(useTransferSuggestionsStore.getState())).toEqual([]);
  });
});

describe('selectVisibleCandidates', () => {
  it('returns all candidates when skip set is empty', () => {
    const state: TransferSuggestionsState = {
      candidates: [candidate('a|b'), candidate('c|d')],
      sessionSkips: new Set(),
      lastRecomputeMs: 0,
      lastRecomputeAt: 0,
      focusedPairKey: null,
    };
    expect(selectVisibleCandidates(state)).toHaveLength(2);
  });

  it('filters skipped pair keys', () => {
    const state: TransferSuggestionsState = {
      candidates: [candidate('a|b'), candidate('c|d')],
      sessionSkips: new Set(['c|d']),
      lastRecomputeMs: 0,
      lastRecomputeAt: 0,
      focusedPairKey: null,
    };
    const visible = selectVisibleCandidates(state);
    expect(visible).toHaveLength(1);
    expect(visible[0].pairKey).toBe('a|b');
  });
});
