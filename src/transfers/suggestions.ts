import { parseISO } from 'date-fns';
import type { Transaction } from '@/transactions/types';
import {
  anyHint,
  computeHintSignals,
  type DescriptionHintSignals,
} from '@/transfers/descriptionHints';

export const HIGH_AMOUNT_TOLERANCE = 0.001;
export const MEDIUM_AMOUNT_TOLERANCE = 0.005;
export const CANDIDATE_AMOUNT_TOLERANCE = 0.01;
export const HIGH_MAX_DELTA_DAYS = 1;
export const MEDIUM_MAX_DELTA_DAYS = 2;

export type ConfidenceBucket = 'High' | 'Medium' | 'Low';

export interface SuggestionTxn {
  readonly txn: Transaction;
  readonly amount_in_main: number;
  readonly account_name: string;
}

export interface SuggestTransferPairsInput {
  readonly txns: readonly SuggestionTxn[];
  readonly windowDays: number;
}

export interface CandidatePair {
  readonly pairKey: string;
  readonly outflow: Transaction;
  readonly inflow: Transaction;
  readonly outflowAmountMain: number;
  readonly inflowAmountMain: number;
  readonly outflowAccountName: string;
  readonly inflowAccountName: string;
  readonly deltaDays: number;
  readonly amountTolerance: number;
  readonly confidence: ConfidenceBucket;
  readonly hints: DescriptionHintSignals;
}

export function pairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
}

export function suggestTransferPairs(input: SuggestTransferPairsInput): CandidatePair[] {
  const { txns, windowDays } = input;
  if (windowDays <= 0) return [];

  const eligible = txns.filter(isEligible);
  if (eligible.length < 2) return [];

  const sorted = eligible
    .map((e) => ({
      entry: e,
      magnitude: Math.abs(e.amount_in_main),
      epochDay: epochDayOf(e.txn.date),
    }))
    .sort((x, y) => x.magnitude - y.magnitude);

  const pairs: CandidatePair[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    if (a.magnitude === 0) continue;
    const maxAllowed = a.magnitude * (1 + CANDIDATE_AMOUNT_TOLERANCE);
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (b.magnitude > maxAllowed) break;
      const pair = tryBuildPair(a.entry, a.epochDay, b.entry, b.epochDay, windowDays);
      if (pair) pairs.push(pair);
    }
  }

  return pairs;
}

function isEligible(e: SuggestionTxn): boolean {
  const t = e.txn;
  return t.deleted_at === null && isEmptyTransferId(t.transfer_id);
}

function isEmptyTransferId(value: string | null): boolean {
  return value === null || value.trim().length === 0;
}

function epochDayOf(iso: string): number {
  return Math.floor(parseISO(iso).getTime() / 86_400_000);
}

function tryBuildPair(
  a: SuggestionTxn,
  aEpoch: number,
  b: SuggestionTxn,
  bEpoch: number,
  windowDays: number,
): CandidatePair | null {
  const ta = a.txn;
  const tb = b.txn;
  if (ta.account_id === tb.account_id) return null;

  const aSign = Math.sign(ta.original_amount);
  const bSign = Math.sign(tb.original_amount);
  if (aSign === 0 || bSign === 0) return null;
  if (aSign === bSign) return null;

  const deltaDays = Math.abs(aEpoch - bEpoch);
  if (deltaDays > windowDays) return null;

  const aMag = Math.abs(a.amount_in_main);
  const bMag = Math.abs(b.amount_in_main);
  const denom = Math.max(aMag, bMag);
  if (denom === 0) return null;
  const tolerance = Math.abs(a.amount_in_main + b.amount_in_main) / denom;
  if (tolerance > CANDIDATE_AMOUNT_TOLERANCE) return null;

  const outflowFirst = ta.original_amount < 0;
  const outflow = outflowFirst ? a : b;
  const inflow = outflowFirst ? b : a;

  const hints = computeHintSignals(
    { description: ta.description, counterpartyAccountName: b.account_name },
    { description: tb.description, counterpartyAccountName: a.account_name },
  );

  const sameCurrency = ta.original_currency === tb.original_currency;
  const confidence = bucket(deltaDays, tolerance, hints, sameCurrency);

  return {
    pairKey: pairKey(ta.id, tb.id),
    outflow: outflow.txn,
    inflow: inflow.txn,
    outflowAmountMain: outflow.amount_in_main,
    inflowAmountMain: inflow.amount_in_main,
    outflowAccountName: outflow.account_name,
    inflowAccountName: inflow.account_name,
    deltaDays,
    amountTolerance: tolerance,
    confidence,
    hints,
  };
}

function bucket(
  deltaDays: number,
  tolerance: number,
  hints: DescriptionHintSignals,
  sameCurrency: boolean,
): ConfidenceBucket {
  if (deltaDays <= HIGH_MAX_DELTA_DAYS && tolerance <= HIGH_AMOUNT_TOLERANCE && anyHint(hints)) {
    return 'High';
  }
  if (
    deltaDays <= MEDIUM_MAX_DELTA_DAYS &&
    tolerance <= MEDIUM_AMOUNT_TOLERANCE &&
    (anyHint(hints) || sameCurrency)
  ) {
    return 'Medium';
  }
  return 'Low';
}
