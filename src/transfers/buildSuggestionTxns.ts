import type { Account } from '@/accounts/types';
import type { Transaction } from '@/transactions/types';
import type { SuggestionTxn } from '@/transfers/suggestions';

export interface FxCacheReader {
  get(key: { date: string; base: string; quote: string }): { rate: number } | null;
}

export interface BuildSuggestionTxnsInput {
  readonly txns: readonly Transaction[];
  readonly accounts: readonly Account[];
  readonly fxCache: FxCacheReader;
  readonly mainCurrency: string;
}

export function buildSuggestionTxns(input: BuildSuggestionTxnsInput): SuggestionTxn[] {
  const { txns, accounts, fxCache, mainCurrency } = input;
  const accountById = new Map<string, Account>();
  for (const a of accounts) accountById.set(a.id, a);

  const out: SuggestionTxn[] = [];
  for (const t of txns) {
    const account = accountById.get(t.account_id);
    if (!account) continue;
    const main = convertCacheOnly(
      t.original_amount,
      t.original_currency,
      mainCurrency,
      t.date,
      fxCache,
    );
    if (main === null) continue;
    out.push({ txn: t, amount_in_main: main, account_name: account.name });
  }
  return out;
}

function convertCacheOnly(
  amount: number,
  from: string,
  to: string,
  date: string,
  cache: FxCacheReader,
): number | null {
  if (from === to) return amount;
  const direct = cache.get({ date, base: from, quote: to });
  if (direct) return amount * direct.rate;
  const inverse = cache.get({ date, base: to, quote: from });
  if (inverse && inverse.rate !== 0) return amount / inverse.rate;
  return null;
}
