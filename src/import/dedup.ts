import type { CsvRow } from '@/csv/schema';
import type { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import type { Transaction } from '@/transactions/types';
import { computeTxnId } from '@/transactions/computeTxnId';
import type { NormalizedRow } from '@/import/types';

export interface DedupBuckets {
  readonly toInsert: NormalizedRow[];
  readonly toEnrich: { existing: Transaction; from: NormalizedRow }[];
  readonly toRestore: { existing: Transaction; from: NormalizedRow }[];
}

export function dedupRows(
  rows: readonly CsvRow[],
  nameToAccountId: ReadonlyMap<string, string>,
  txns: TransactionsAdapter,
): DedupBuckets {
  const buckets: DedupBuckets = { toInsert: [], toEnrich: [], toRestore: [] };
  const existing = txns.list({ includeDeleted: true });
  const byTransactionId = new Map<string, Transaction>();
  const byHash = new Map<string, Transaction>();
  for (const t of existing) {
    if (t.transaction_id && t.transaction_id.length > 0) {
      byTransactionId.set(t.transaction_id, t);
    }
    byHash.set(t.id, t);
  }

  for (const row of rows) {
    const account_id = nameToAccountId.get(row.account);
    if (!account_id) {
      throw new Error(`account ${row.account} unresolved during dedup`);
    }
    const normalized: NormalizedRow = {
      raw: row,
      account_id,
      precomputed_id: computeTxnId({
        date: row.date,
        original_amount: row.amount,
        original_currency: row.currency,
        description: row.description,
        account_id,
      }),
    };

    const strongId = row.transaction_id.trim();
    if (strongId.length > 0) {
      const dup = byTransactionId.get(strongId);
      if (dup) {
        if (dup.deleted_at) buckets.toRestore.push({ existing: dup, from: normalized });
        else buckets.toEnrich.push({ existing: dup, from: normalized });
        continue;
      }
    }
    const hashDup = byHash.get(normalized.precomputed_id);
    if (hashDup) {
      if (hashDup.deleted_at) buckets.toRestore.push({ existing: hashDup, from: normalized });
      else buckets.toEnrich.push({ existing: hashDup, from: normalized });
      continue;
    }
    buckets.toInsert.push(normalized);
  }
  return buckets;
}
