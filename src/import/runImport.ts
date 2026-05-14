import type { Logger } from '@/logging/logger';
import type { AccountsAdapter } from '@/accounts/accountsAdapter';
import type { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import type { FinanceDb } from '@/db/financeDb';
import type { Transaction } from '@/transactions/types';
import { parseCsv } from '@/import/parseCsv';
import { validateCsvRows } from '@/csv/validate';
import { discoverAccounts } from '@/import/discoverAccounts';
import { dedupRows, type DedupBuckets } from '@/import/dedup';
import { classifyTransfers } from '@/transfers/classifyTransfers';
import type { ConvertToMain } from '@/transfers/types';
import type { ImportResult, ImportTransferError, NormalizedRow } from '@/import/types';

export interface RunImportOptions {
  readonly text: string;
  readonly accounts: AccountsAdapter;
  readonly transactions: TransactionsAdapter;
  readonly db: FinanceDb;
  readonly logger: Logger;
  readonly convert: ConvertToMain;
}

export async function runImport(options: RunImportOptions): Promise<ImportResult> {
  const { text, accounts, transactions, db, logger, convert } = options;

  const start = Date.now();
  const parsed = parseCsv(text);
  if (parsed.errors.length > 0) {
    logger.warn('import.parse.failed', { errors: parsed.errors.length });
    return {
      ok: false,
      stage: 'parse',
      rowErrors: parsed.errors.map((e) => ({
        row: typeof e.row === 'number' ? e.row + 1 : 0,
        field: '(parse)',
        reason: e.message,
      })),
    };
  }

  const validated = validateCsvRows(parsed.rows);
  if (!validated.ok) {
    logger.warn('import.validate.failed', { errors: validated.error.errors.length });
    return { ok: false, stage: 'validate', rowErrors: validated.error.errors };
  }
  const rows = validated.value;

  const result = await db.transactionAsync(async () => {
    const discovery = discoverAccounts(rows, accounts);
    const buckets = dedupRows(rows, discovery.nameToId, transactions);

    const transferErrors = await checkTransferGate(buckets, transactions, convert);
    if (transferErrors.length > 0) {
      return { ok: false as const, stage: 'transfer-gate' as const, transferErrors };
    }

    const orphanCount = insertNewRows(transactions, buckets.toInsert);
    const enrichedCount = applyEnrichments(transactions, buckets.toEnrich);
    const restoredCount = applyRestorations(transactions, buckets.toRestore);

    return {
      ok: true as const,
      summary: {
        importedRows: buckets.toInsert.length + restoredCount,
        newAccounts: discovery.created.length,
        enrichedRows: enrichedCount,
        orphanTransfers: orphanCount,
        fxBackfillPairs: collectDistinctFxPairs(buckets.toInsert),
      },
    };
  });

  const durationMs = Date.now() - start;
  if (result.ok) {
    logger.info('import.ok', {
      rows: result.summary.importedRows,
      newAccounts: result.summary.newAccounts,
      enriched: result.summary.enrichedRows,
      durationMs,
    });
  } else {
    logger.warn('import.rejected', { stage: result.stage, durationMs });
  }
  return result;
}

function collectDistinctFxPairs(
  rows: readonly { raw: { date: string; currency: string } }[],
): ReadonlyArray<{ date: string; currency: string }> {
  const seen = new Set<string>();
  const out: { date: string; currency: string }[] = [];
  for (const r of rows) {
    const key = `${r.raw.date}|${r.raw.currency}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ date: r.raw.date, currency: r.raw.currency });
  }
  return out;
}

async function checkTransferGate(
  buckets: DedupBuckets,
  transactions: TransactionsAdapter,
  convert: ConvertToMain,
): Promise<ImportTransferError[]> {
  const transferIdsTouched = new Set<string>();
  for (const r of buckets.toInsert) {
    if (r.raw.transfer_id) transferIdsTouched.add(r.raw.transfer_id);
  }
  if (transferIdsTouched.size === 0) return [];

  const allCandidates = [
    ...buckets.toInsert.map((n) => insertedCandidate(n)),
    ...transactions.list({ includeDeleted: false }),
  ];
  const touchedTxns = allCandidates.filter(
    (t) => t.transfer_id !== null && transferIdsTouched.has(t.transfer_id),
  );
  const classified = await classifyTransfers(touchedTxns, convert);
  const transferErrors: ImportTransferError[] = [];
  for (const [transferId, status] of classified) {
    if (status.kind !== 'invalid') continue;
    for (const reason of status.reasons) {
      transferErrors.push({ transfer_id: transferId, reason });
    }
  }
  return transferErrors;
}

function insertedCandidate(n: NormalizedRow): Transaction {
  return {
    id: n.precomputed_id,
    date: n.raw.date,
    original_amount: n.raw.amount,
    original_currency: n.raw.currency,
    description: n.raw.description,
    category: n.raw.category,
    account_id: n.account_id,
    transaction_id: n.raw.transaction_id || null,
    transfer_id: n.raw.transfer_id || null,
    deleted_at: null,
    created_at: '',
    updated_at: '',
  };
}

function insertNewRows(
  transactions: TransactionsAdapter,
  toInsert: readonly NormalizedRow[],
): number {
  let orphanCount = 0;
  for (const item of toInsert) {
    transactions.insert({
      date: item.raw.date,
      original_amount: item.raw.amount,
      original_currency: item.raw.currency,
      description: item.raw.description,
      category: item.raw.category,
      account_id: item.account_id,
      transaction_id: item.raw.transaction_id || null,
      transfer_id: item.raw.transfer_id || null,
    });
    if (item.raw.transfer_id && isOrphanWithin(toInsert, item)) {
      orphanCount++;
    }
  }
  return orphanCount;
}

function isOrphanWithin(toInsert: readonly NormalizedRow[], item: NormalizedRow): boolean {
  return !toInsert.some(
    (other) =>
      other !== item &&
      other.raw.transfer_id === item.raw.transfer_id &&
      other.account_id !== item.account_id,
  );
}

function buildIdsPatch(existing: Transaction, from: NormalizedRow): Record<string, string | null> {
  const patch: Record<string, string | null> = {};
  const incomingTxnId = from.raw.transaction_id.trim();
  if (
    (!existing.transaction_id || existing.transaction_id.length === 0) &&
    incomingTxnId.length > 0
  ) {
    patch.transaction_id = incomingTxnId;
  }
  const incomingTransferId = from.raw.transfer_id.trim();
  if (
    (!existing.transfer_id || existing.transfer_id.length === 0) &&
    incomingTransferId.length > 0
  ) {
    patch.transfer_id = incomingTransferId;
  }
  return patch;
}

function applyEnrichments(
  transactions: TransactionsAdapter,
  items: readonly { existing: Transaction; from: NormalizedRow }[],
): number {
  let count = 0;
  for (const { existing, from } of items) {
    const patch = buildIdsPatch(existing, from);
    if (Object.keys(patch).length > 0) {
      transactions.update(existing.id, patch);
      count++;
    }
  }
  return count;
}

function applyRestorations(
  transactions: TransactionsAdapter,
  items: readonly { existing: Transaction; from: NormalizedRow }[],
): number {
  let count = 0;
  for (const { existing, from } of items) {
    transactions.restore(existing.id);
    count++;
    const patch = buildIdsPatch(existing, from);
    if (Object.keys(patch).length > 0) {
      transactions.update(existing.id, patch);
    }
  }
  return count;
}
