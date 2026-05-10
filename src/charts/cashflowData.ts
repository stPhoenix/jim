import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';

export interface CashflowBucket {
  readonly month: string; // YYYY-MM
  readonly income: number;
  readonly expense: number;
  readonly net: number;
}

export interface CashflowInput {
  readonly txns: readonly Transaction[];
  readonly transferStatus: ReadonlyMap<string, TransferStatus['kind']>;
  readonly accountFilterActive: boolean;
  readonly convertSync: (txn: Transaction) => number | null;
}

export function shapeCashflow(input: CashflowInput): {
  buckets: CashflowBucket[];
  ratePending: boolean;
} {
  const map = new Map<string, { income: number; expense: number }>();
  let pending = false;
  for (const t of input.txns) {
    if (t.deleted_at !== null) continue;
    if (!input.accountFilterActive) {
      const status = input.transferStatus.get(t.id);
      if (status === 'paired' || status === 'orphan') continue;
    }
    const v = input.convertSync(t);
    if (v === null) {
      pending = true;
      continue;
    }
    const month = t.date.slice(0, 7);
    const bucket = map.get(month) ?? { income: 0, expense: 0 };
    if (v < 0) bucket.expense += -v;
    else bucket.income += v;
    map.set(month, bucket);
  }
  const buckets = Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, b]) => ({
      month,
      income: b.income,
      expense: b.expense,
      net: b.income - b.expense,
    }));
  return { buckets, ratePending: pending };
}
