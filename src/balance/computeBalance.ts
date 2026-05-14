import type { OpeningBalance } from '@/openingBalances/types';
import type { Transaction } from '@/transactions/types';
import type { ConvertToMain } from '@/transfers/types';

export interface ComputeBalanceOptions {
  readonly accountId?: string;
  readonly asOf: string;
  readonly mainCurrency: string;
  readonly openingBalances: readonly OpeningBalance[];
  readonly txns: readonly Transaction[];
  readonly convert: ConvertToMain;
}

export interface BalanceResult {
  readonly balance: number;
  readonly ratePending: boolean;
}

export async function computeBalance(options: ComputeBalanceOptions): Promise<BalanceResult> {
  const { accountId, asOf, openingBalances, txns, convert } = options;
  const afterOb = await accumulate(
    openingBalances,
    (o) => (accountId === undefined || o.account_id === accountId) && o.date <= asOf,
    (o) => ({ amount: o.amount, currency: o.currency, date: o.date }),
    convert,
    { total: 0, pending: false },
  );
  const final = await accumulate(
    txns,
    (t) =>
      t.deleted_at === null &&
      (accountId === undefined || t.account_id === accountId) &&
      t.date <= asOf,
    (t) => ({ amount: t.original_amount, currency: t.original_currency, date: t.date }),
    convert,
    afterOb,
  );
  return { balance: final.total, ratePending: final.pending };
}

interface AccumState {
  readonly total: number;
  readonly pending: boolean;
}

async function accumulate<T>(
  rows: readonly T[],
  predicate: (row: T) => boolean,
  extract: (row: T) => { amount: number; currency: string; date: string },
  convert: ConvertToMain,
  start: AccumState,
): Promise<AccumState> {
  let total = start.total;
  let pending = start.pending;
  for (const row of rows) {
    if (!predicate(row)) continue;
    const { amount, currency, date } = extract(row);
    const inMain = await convert(amount, currency, date);
    if (inMain === null) {
      pending = true;
      continue;
    }
    total += inMain;
  }
  return { total, pending };
}

export interface AggregateBalanceOptions {
  readonly asOf: string;
  readonly mainCurrency: string;
  readonly openingBalances: readonly OpeningBalance[];
  readonly txns: readonly Transaction[];
  readonly nonArchivedAccountIds: ReadonlySet<string>;
  readonly convert: ConvertToMain;
}

export async function computeAggregateBalance(
  options: AggregateBalanceOptions,
): Promise<BalanceResult> {
  const filteredOpening = options.openingBalances.filter((ob) =>
    options.nonArchivedAccountIds.has(ob.account_id),
  );
  const filteredTxns = options.txns.filter(
    (t) => t.deleted_at === null && options.nonArchivedAccountIds.has(t.account_id),
  );
  return computeBalance({
    asOf: options.asOf,
    mainCurrency: options.mainCurrency,
    openingBalances: filteredOpening,
    txns: filteredTxns,
    convert: options.convert,
  });
}
