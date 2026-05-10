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
  let total = 0;
  let pending = false;

  for (const ob of openingBalances) {
    if (accountId !== undefined && ob.account_id !== accountId) continue;
    if (ob.date > asOf) continue;
    const inMain = await convert(ob.amount, ob.currency, ob.date);
    if (inMain === null) {
      pending = true;
      continue;
    }
    total += inMain;
  }

  for (const t of txns) {
    if (t.deleted_at !== null) continue;
    if (accountId !== undefined && t.account_id !== accountId) continue;
    if (t.date > asOf) continue;
    const inMain = await convert(t.original_amount, t.original_currency, t.date);
    if (inMain === null) {
      pending = true;
      continue;
    }
    total += inMain;
  }

  return { balance: total, ratePending: pending };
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
