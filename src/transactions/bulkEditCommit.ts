import type { FinanceDb } from '@/db/financeDb';
import type { Logger } from '@/logging/logger';
import type { Transaction } from '@/transactions/types';
import { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import { classifyBulkSelection } from '@/transactions/bulkEditPreflight';
import type { TransferStatusKind } from '@/transactions/bulkEditPreflight';
import { TransferPairOps } from '@/transfers/transferPairOps';
import type {
  BulkEditConflictResolutions,
  BulkEditFormValues,
} from '@/ui/modals/bulkEditFormSchema';

export type BulkEditField = 'category' | 'account' | 'type';

export interface BulkEditCommitNotify {
  (message: string, tone?: 'info' | 'success' | 'error'): void;
}

export interface BulkEditCommitInput {
  readonly db: FinanceDb;
  readonly txns: TransactionsAdapter;
  readonly txnsById: ReadonlyMap<string, Transaction>;
  readonly transferStatusMap: ReadonlyMap<string, TransferStatusKind>;
  readonly transferHalvesById: ReadonlyMap<string, readonly Transaction[]>;
  readonly ids: readonly string[];
  readonly values: BulkEditFormValues;
  readonly resolution: BulkEditConflictResolutions;
  readonly logger: Logger;
  readonly notify?: BulkEditCommitNotify;
  readonly now?: () => number;
}

export interface BulkEditCommitResult {
  readonly fields: readonly BulkEditField[];
  readonly affected: number;
  readonly skippedRows: number;
  readonly unlinkedPairs: number;
  readonly durationMs: number;
}

export function commitBulkEdit(input: BulkEditCommitInput): BulkEditCommitResult {
  const {
    db,
    txns,
    txnsById,
    transferStatusMap,
    transferHalvesById,
    ids,
    values,
    resolution,
    logger,
    notify,
  } = input;
  const clock = input.now ?? Date.now;
  const start = clock();

  const fields: BulkEditField[] = [];
  if (values.category !== undefined) fields.push('category');
  if (values.account_id !== undefined) fields.push('account');
  if (values.target_type !== undefined) fields.push('type');

  const preflight = classifyBulkSelection(ids, txnsById, transferStatusMap, {
    ...(values.category !== undefined ? { category: true } : {}),
    ...(values.account_id !== undefined ? { account: true } : {}),
    ...(values.target_type !== undefined ? { type: true } : {}),
  });

  const accountConflictIds = new Set(
    preflight.pairedConflicts.filter((c) => c.reasons.includes('account')).map((c) => c.id),
  );
  const typeConflictIds = new Set(
    preflight.pairedConflicts.filter((c) => c.reasons.includes('type')).map((c) => c.id),
  );

  const skipAccount = resolution.accountConflictResolution === 'skip';
  const skipType = resolution.typeConflictResolution === 'skip';
  const unlinkAccount = resolution.accountConflictResolution === 'unlink-and-apply';
  const unlinkType = resolution.typeConflictResolution === 'unlink-and-apply';

  const skippedIds = new Set<string>();
  if (skipAccount) for (const id of accountConflictIds) skippedIds.add(id);
  if (skipType) for (const id of typeConflictIds) skippedIds.add(id);

  const transferIdsToUnlink = new Set<string>();
  for (const c of preflight.pairedConflicts) {
    if (unlinkAccount && c.reasons.includes('account')) transferIdsToUnlink.add(c.transfer_id);
    if (unlinkType && c.reasons.includes('type')) transferIdsToUnlink.add(c.transfer_id);
  }

  const workingIds = new Set<string>();
  for (const id of ids) {
    if (!skippedIds.has(id)) workingIds.add(id);
  }
  if (values.category !== undefined) {
    for (const cp of preflight.categoryPaired) {
      if (skippedIds.has(cp.id)) continue;
      const halves = transferHalvesById.get(cp.transfer_id);
      if (!halves) continue;
      for (const half of halves) {
        if (!skippedIds.has(half.id)) workingIds.add(half.id);
      }
    }
  }

  const workingArr = Array.from(workingIds);
  const pairOps = new TransferPairOps({ db, transactions: txns });

  db.transaction(() => {
    for (const transferId of transferIdsToUnlink) {
      pairOps.unlinkPair(transferId);
    }
    const patch: { category?: string; account_id?: string } = {};
    if (values.category !== undefined) patch.category = values.category;
    if (values.account_id !== undefined) patch.account_id = values.account_id;
    if (Object.keys(patch).length > 0 && workingArr.length > 0) {
      txns.bulkUpdate(workingArr, patch);
    }
    if (values.target_type !== undefined && workingArr.length > 0) {
      txns.bulkApplyTypeChange(workingArr, values.target_type);
    }
  });

  const result: BulkEditCommitResult = {
    fields,
    affected: workingArr.length,
    skippedRows: skippedIds.size,
    unlinkedPairs: transferIdsToUnlink.size,
    durationMs: clock() - start,
  };

  logger.info('txn.bulkEdit', {
    count: ids.length,
    fields: result.fields,
    unlinkedPairs: result.unlinkedPairs,
    skippedRows: result.skippedRows,
    durationMs: result.durationMs,
  });
  notify?.(`Updated ${result.affected} transactions`, 'success');

  return result;
}
