import { create } from 'zustand';
import type { CandidatePair } from '@/transfers/suggestions';

export interface TransferSuggestionsState {
  readonly candidates: readonly CandidatePair[];
  readonly sessionSkips: ReadonlySet<string>;
  readonly lastRecomputeMs: number;
  readonly lastRecomputeAt: number;
  readonly focusedPairKey: string | null;
}

export interface TransferSuggestionsActions {
  setCandidates(candidates: readonly CandidatePair[], elapsedMs: number): void;
  addSkip(pairKey: string): void;
  clearSkips(): void;
  forgetPair(pairKey: string): void;
  setFocusedPair(pairKey: string | null): void;
  toggleFocusedPair(pairKey: string): void;
  requestRecompute(): void;
}

export type TransferSuggestionsStore = TransferSuggestionsState & TransferSuggestionsActions;

export const DEFAULT_TRANSFER_SUGGESTIONS_STATE: TransferSuggestionsState = {
  candidates: [],
  sessionSkips: new Set<string>(),
  lastRecomputeMs: 0,
  lastRecomputeAt: 0,
  focusedPairKey: null,
};

export type TransferSuggestionsRunner = () => void;

let runner: TransferSuggestionsRunner | null = null;

export function setTransferSuggestionsRunner(next: TransferSuggestionsRunner | null): void {
  runner = next;
}

export const useTransferSuggestionsStore = create<TransferSuggestionsStore>((set) => ({
  ...DEFAULT_TRANSFER_SUGGESTIONS_STATE,
  setCandidates: (candidates, elapsedMs) =>
    set((s) => {
      const focusStillValid =
        s.focusedPairKey !== null && candidates.some((c) => c.pairKey === s.focusedPairKey);
      return {
        candidates,
        lastRecomputeMs: elapsedMs,
        lastRecomputeAt: Date.now(),
        focusedPairKey: focusStillValid ? s.focusedPairKey : null,
      };
    }),
  addSkip: (pairKey) =>
    set((s) => {
      const next = new Set(s.sessionSkips);
      next.add(pairKey);
      return {
        sessionSkips: next,
        focusedPairKey: s.focusedPairKey === pairKey ? null : s.focusedPairKey,
      };
    }),
  clearSkips: () => set({ sessionSkips: new Set() }),
  forgetPair: (pairKey) =>
    set((s) => ({
      candidates: s.candidates.filter((c) => c.pairKey !== pairKey),
      focusedPairKey: s.focusedPairKey === pairKey ? null : s.focusedPairKey,
    })),
  setFocusedPair: (pairKey) => set({ focusedPairKey: pairKey }),
  toggleFocusedPair: (pairKey) =>
    set((s) => ({ focusedPairKey: s.focusedPairKey === pairKey ? null : pairKey })),
  requestRecompute: () => {
    runner?.();
  },
}));

export function selectVisibleCandidates(state: TransferSuggestionsState): CandidatePair[] {
  return state.candidates.filter((c) => !state.sessionSkips.has(c.pairKey));
}

export function selectAlternates(state: TransferSuggestionsState): CandidatePair[] {
  const key = state.focusedPairKey;
  if (key === null) return [];
  const focused = state.candidates.find((c) => c.pairKey === key);
  if (!focused) return [];
  const sharedIds = new Set([focused.outflow.id, focused.inflow.id]);
  return state.candidates.filter(
    (c) =>
      c.pairKey !== focused.pairKey &&
      !state.sessionSkips.has(c.pairKey) &&
      (sharedIds.has(c.outflow.id) || sharedIds.has(c.inflow.id)),
  );
}
