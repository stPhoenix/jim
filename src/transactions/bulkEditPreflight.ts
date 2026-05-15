import type { Transaction } from '@/transactions/types';

export interface BulkSelectionFields {
  readonly category?: true;
  readonly account?: true;
  readonly type?: true;
}

export type PairedConflictReason = 'account' | 'type';

export interface BulkSelectionPairedConflict {
  readonly id: string;
  readonly transfer_id: string;
  readonly reasons: readonly PairedConflictReason[];
}

export interface BulkSelectionCategoryPair {
  readonly id: string;
  readonly transfer_id: string;
}

export interface BulkSelectionClassification {
  readonly clean: readonly string[];
  readonly pairedConflicts: readonly BulkSelectionPairedConflict[];
  readonly categoryPaired: readonly BulkSelectionCategoryPair[];
}

export type TransferStatusKind = 'paired' | 'orphan' | 'invalid';

export function classifyBulkSelection(
  ids: readonly string[],
  txnsById: ReadonlyMap<string, Transaction>,
  transferStatusById: ReadonlyMap<string, TransferStatusKind>,
  fields: BulkSelectionFields,
): BulkSelectionClassification {
  const clean: string[] = [];
  const pairedConflicts: BulkSelectionPairedConflict[] = [];
  const categoryPaired: BulkSelectionCategoryPair[] = [];

  const wantsAccount = fields.account === true;
  const wantsType = fields.type === true;
  const wantsCategory = fields.category === true;

  for (const id of ids) {
    const txn = txnsById.get(id);
    if (!txn) continue;
    const status = transferStatusById.get(id);
    const isPaired = status === 'paired' && txn.transfer_id !== null;
    if (!isPaired) {
      clean.push(id);
      continue;
    }
    const transferId = txn.transfer_id as string;
    const reasons: PairedConflictReason[] = [];
    if (wantsAccount) reasons.push('account');
    if (wantsType) reasons.push('type');
    if (reasons.length > 0) {
      pairedConflicts.push({ id, transfer_id: transferId, reasons });
    } else {
      clean.push(id);
    }
    if (wantsCategory) {
      categoryPaired.push({ id, transfer_id: transferId });
    }
  }

  return { clean, pairedConflicts, categoryPaired };
}
