import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';

export interface PieSlice {
  readonly name: string;
  readonly value: number;
  readonly ratePending?: boolean;
}

export interface PieDataInput {
  readonly txns: readonly Transaction[];
  readonly transferStatus: ReadonlyMap<string, TransferStatus['kind']>;
  readonly accountFilterActive: boolean;
  readonly convertSync: (txn: Transaction) => number | null;
}

function shouldExcludeTransfer(
  txn: Transaction,
  transferStatus: ReadonlyMap<string, TransferStatus['kind']>,
  accountFilterActive: boolean,
): boolean {
  if (accountFilterActive) return false;
  const status = transferStatus.get(txn.id);
  return status === 'paired' || status === 'orphan';
}

export function expenseVsIncome(input: PieDataInput): { slices: PieSlice[]; ratePending: boolean } {
  let expense = 0;
  let income = 0;
  let pending = false;
  for (const t of input.txns) {
    if (t.deleted_at !== null) continue;
    if (shouldExcludeTransfer(t, input.transferStatus, input.accountFilterActive)) continue;
    const v = input.convertSync(t);
    if (v === null) {
      pending = true;
      continue;
    }
    if (v < 0) expense += -v;
    else income += v;
  }
  const slices: PieSlice[] = [];
  if (expense > 0) slices.push({ name: 'Expense', value: expense });
  if (income > 0) slices.push({ name: 'Income', value: income });
  return { slices, ratePending: pending };
}

export function expenseByCategory(input: PieDataInput): {
  slices: PieSlice[];
  ratePending: boolean;
} {
  return groupByCategory(
    input,
    (v) => v < 0,
    (v) => -v,
  );
}

export function incomeByCategory(input: PieDataInput): {
  slices: PieSlice[];
  ratePending: boolean;
} {
  return groupByCategory(
    input,
    (v) => v > 0,
    (v) => v,
  );
}

function groupByCategory(
  input: PieDataInput,
  predicate: (mainValue: number) => boolean,
  toMagnitude: (mainValue: number) => number,
): { slices: PieSlice[]; ratePending: boolean } {
  const sums = new Map<string, number>();
  let pending = false;
  for (const t of input.txns) {
    if (t.deleted_at !== null) continue;
    if (shouldExcludeTransfer(t, input.transferStatus, input.accountFilterActive)) continue;
    const v = input.convertSync(t);
    if (v === null) {
      pending = true;
      continue;
    }
    if (!predicate(v)) continue;
    sums.set(t.category, (sums.get(t.category) ?? 0) + toMagnitude(v));
  }
  const slices = Array.from(sums.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  return { slices, ratePending: pending };
}
