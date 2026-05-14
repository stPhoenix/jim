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
  const { byTransactionId, byHash } = buildLookupMaps(txns.list({ includeDeleted: true }));

  for (const row of rows) {
    const normalized = normaliseRow(row, nameToAccountId);
    const match = findMatch(row, normalized, byTransactionId, byHash);
    if (match === null) {
      buckets.toInsert.push(normalized);
      continue;
    }
    if (match.deleted_at) buckets.toRestore.push({ existing: match, from: normalized });
    else buckets.toEnrich.push({ existing: match, from: normalized });
  }
  return buckets;
}

function buildLookupMaps(existing: readonly Transaction[]): {
  byTransactionId: Map<string, Transaction>;
  byHash: Map<string, Transaction>;
} {
  const byTransactionId = new Map<string, Transaction>();
  const byHash = new Map<string, Transaction>();
  for (const t of existing) {
    if (t.transaction_id && t.transaction_id.length > 0) {
      byTransactionId.set(t.transaction_id, t);
    }
    byHash.set(t.id, t);
  }
  return { byTransactionId, byHash };
}

function normaliseRow(row: CsvRow, nameToAccountId: ReadonlyMap<string, string>): NormalizedRow {
  const account_id = nameToAccountId.get(row.account);
  if (!account_id) {
    throw new Error(`account ${row.account} unresolved during dedup`);
  }
  return {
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
}

function findMatch(
  row: CsvRow,
  normalized: NormalizedRow,
  byTransactionId: ReadonlyMap<string, Transaction>,
  byHash: ReadonlyMap<string, Transaction>,
): Transaction | null {
  const strongId = row.transaction_id.trim();
  if (strongId.length > 0) {
    const dup = byTransactionId.get(strongId);
    if (dup) return dup;
  }
  return byHash.get(normalized.precomputed_id) ?? null;
}
