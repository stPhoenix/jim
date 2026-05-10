import type { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import type { FinanceDb } from '@/db/financeDb';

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
