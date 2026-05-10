import type { CsvRow } from '@/csv/schema';
import type { AccountsAdapter } from '@/accounts/accountsAdapter';
import type { Account } from '@/accounts/types';

export interface AccountDiscoveryResult {
  readonly nameToId: ReadonlyMap<string, string>;
  readonly created: readonly Account[];
}

export function discoverAccounts(
  rows: readonly CsvRow[],
  accounts: AccountsAdapter,
): AccountDiscoveryResult {
  const existing = accounts.list({ includeArchived: true });
  const byName = new Map<string, string>();
  for (const acct of existing) {
    if (!byName.has(acct.name)) byName.set(acct.name, acct.id);
  }
  const created: Account[] = [];
  for (const row of rows) {
    if (byName.has(row.account)) continue;
    const newAcct = accounts.create({
      name: row.account,
      primary_currency: row.currency,
    });
    byName.set(newAcct.name, newAcct.id);
    created.push(newAcct);
  }
  return { nameToId: byName, created };
}
