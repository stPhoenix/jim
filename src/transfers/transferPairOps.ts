import type { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import type { FinanceDb } from '@/db/financeDb';
import type { Transaction } from '@/transactions/types';
import { randomId } from '@/util/randomId';
import { pairKey } from '@/transfers/suggestions';
import { formatAmount as defaultFormatAmount } from '@/format';

export interface TransferPairOpsOptions {
  readonly db: FinanceDb;
  readonly transactions: TransactionsAdapter;
}

export class TransferPairOps {
  private readonly db: FinanceDb;
  private readonly transactions: TransactionsAdapter;

  constructor(options: TransferPairOpsOptions) {
    this.db = options.db;
    this.transactions = options.transactions;
  }

  softDeletePair(transferId: string): { softDeleted: number } {
    let count = 0;
    this.db.transaction(() => {
      const halves = this.transactions.list({ transferIds: [transferId] });
      for (const half of halves) {
        this.transactions.softDelete(half.id);
        count++;
      }
    });
    return { softDeleted: count };
  }

  unlinkPair(transferId: string): { unlinked: number } {
    let count = 0;
    this.db.transaction(() => {
      const halves = this.transactions.list({ transferIds: [transferId] });
      for (const half of halves) {
        this.transactions.update(half.id, { transfer_id: null });
        count++;
      }
    });
    return { unlinked: count };
  }
}

export interface LinkTransferPairDeps {
  readonly db: FinanceDb;
  readonly transactions: TransactionsAdapter;
  readonly idGenerator?: () => string;
  readonly notify?: (message: string) => void;
  readonly onLinked?: (info: LinkedPairInfo) => void;
  readonly formatAmount?: (amount: number, currency: string) => string;
  readonly accountName?: (accountId: string) => string;
}

export interface LinkedPairInfo {
  readonly transferId: string;
  readonly pairKey: string;
  readonly outflow: Transaction;
  readonly inflow: Transaction;
}

export function linkTransferPair(
  a: Transaction,
  b: Transaction,
  deps: LinkTransferPairDeps,
): LinkedPairInfo {
  if (a.id === b.id) throw new Error('linkTransferPair: cannot link a transaction with itself');
  if (a.account_id === b.account_id) {
    throw new Error('linkTransferPair: both halves are on the same account');
  }
  if (Math.sign(a.original_amount) === Math.sign(b.original_amount)) {
    throw new Error('linkTransferPair: both halves have the same sign');
  }
  if (
    (a.transfer_id !== null && a.transfer_id.trim().length > 0) ||
    (b.transfer_id !== null && b.transfer_id.trim().length > 0)
  ) {
    throw new Error('linkTransferPair: one or both halves already linked');
  }
  if (a.deleted_at !== null || b.deleted_at !== null) {
    throw new Error('linkTransferPair: cannot link soft-deleted rows');
  }

  const generate = deps.idGenerator ?? (() => randomId('xfer'));
  const transferId = generate();
  const outflow = a.original_amount < 0 ? a : b;
  const inflow = a.original_amount < 0 ? b : a;
  const fmt = deps.formatAmount ?? defaultFormatAmount;
  const nameOf = deps.accountName ?? ((id: string) => id);

  deps.db.transaction(() => {
    deps.transactions.update(a.id, { transfer_id: transferId });
    deps.transactions.update(b.id, { transfer_id: transferId });
  });

  const info: LinkedPairInfo = {
    transferId,
    pairKey: pairKey(a.id, b.id),
    outflow,
    inflow,
  };

  if (deps.notify) {
    const amount = Math.abs(outflow.original_amount);
    deps.notify(
      `Linked transfer: ${fmt(amount, outflow.original_currency)} · ${nameOf(outflow.account_id)} → ${nameOf(inflow.account_id)}`,
    );
  }
  deps.onLinked?.(info);
  return info;
}
