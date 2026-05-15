import type { FinanceDb } from '@/db/financeDb';
import type { SqlValue } from '@/db/types';
import { computeTxnId } from '@/transactions/computeTxnId';
import type {
  BulkUpdatePatch,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionPatch,
  TxnTargetType,
} from '@/transactions/types';

export interface TransactionsAdapterOptions {
  readonly db: FinanceDb;
  readonly clock?: () => Date;
}

const FORBIDDEN_PATCH_FIELDS = ['original_amount', 'original_currency'] as const;

export class TransactionsAdapter {
  private readonly db: FinanceDb;
  private readonly clock: () => Date;

  constructor(options: TransactionsAdapterOptions) {
    this.db = options.db;
    this.clock = options.clock ?? (() => new Date());
  }

  insert(input: TransactionInput): Transaction {
    if (input.original_amount === 0) {
      throw new Error('original_amount must be non-zero');
    }
    const id = computeTxnId(input);
    const now = this.clock().toISOString();
    this.db.run(
      `INSERT INTO transactions
       (id, date, original_amount, original_currency, description, category, account_id,
        transaction_id, transfer_id, deleted_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      [
        id,
        input.date,
        input.original_amount,
        input.original_currency,
        input.description,
        input.category,
        input.account_id,
        input.transaction_id ?? null,
        input.transfer_id ?? null,
        now,
        now,
      ],
    );
    return {
      id,
      date: input.date,
      original_amount: input.original_amount,
      original_currency: input.original_currency,
      description: input.description,
      category: input.category,
      account_id: input.account_id,
      transaction_id: input.transaction_id ?? null,
      transfer_id: input.transfer_id ?? null,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };
  }

  insertOrIgnore(input: TransactionInput): { inserted: boolean; id: string } {
    const id = computeTxnId(input);
    if (this.get(id)) {
      return { inserted: false, id };
    }
    this.insert(input);
    return { inserted: true, id };
  }

  update(id: string, patch: TransactionPatch): void {
    for (const forbidden of FORBIDDEN_PATCH_FIELDS) {
      if (forbidden in patch) {
        throw new Error(`cannot mutate immutable field ${forbidden} via update()`);
      }
    }
    const fields: string[] = [];
    const params: SqlValue[] = [];
    if (patch.date !== undefined) {
      fields.push('date = ?');
      params.push(patch.date);
    }
    if (patch.description !== undefined) {
      fields.push('description = ?');
      params.push(patch.description);
    }
    if (patch.category !== undefined) {
      fields.push('category = ?');
      params.push(patch.category);
    }
    if (patch.account_id !== undefined) {
      fields.push('account_id = ?');
      params.push(patch.account_id);
    }
    if (patch.transaction_id !== undefined) {
      fields.push('transaction_id = ?');
      params.push(patch.transaction_id);
    }
    if (patch.transfer_id !== undefined) {
      fields.push('transfer_id = ?');
      params.push(patch.transfer_id);
    }
    if (fields.length === 0) return;
    const now = this.clock().toISOString();
    fields.push('updated_at = ?');
    params.push(now);
    params.push(id);
    this.db.run(`UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`, params);
  }

  bulkUpdate(ids: readonly string[], patch: BulkUpdatePatch): { updated: number } {
    const fields: string[] = [];
    if (patch.category !== undefined) fields.push('category');
    if (patch.account_id !== undefined) fields.push('account_id');
    if (fields.length === 0 || ids.length === 0) return { updated: 0 };
    let updated = 0;
    this.db.transaction(() => {
      for (const id of ids) {
        this.update(id, patch);
        updated++;
      }
    });
    return { updated };
  }

  bulkApplyTypeChange(ids: readonly string[], target: TxnTargetType): { flipped: number } {
    if (ids.length === 0) return { flipped: 0 };
    const targetSign = target === 'income' ? 1 : -1;
    let flipped = 0;
    this.db.transaction(() => {
      const placeholders_ = placeholders(ids.length);
      const flippable = this.db.all<{ id: string }>(
        `SELECT id FROM transactions
         WHERE id IN (${placeholders_})
           AND (CASE WHEN original_amount < 0 THEN -1 ELSE 1 END) <> ?`,
        [...ids, targetSign],
      );
      flipped = flippable.length;
      if (flipped === 0) return;
      const now = this.clock().toISOString();
      const flipIds = flippable.map((r) => r.id);
      this.db.run(
        `UPDATE transactions
         SET original_amount = -original_amount, updated_at = ?
         WHERE id IN (${placeholders(flipIds.length)})`,
        [now, ...flipIds],
      );
    });
    return { flipped };
  }

  softDelete(id: string): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?', [
      now,
      now,
      id,
    ]);
  }

  restore(id: string): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE transactions SET deleted_at = NULL, updated_at = ? WHERE id = ?', [
      now,
      id,
    ]);
  }

  hardDelete(id: string): void {
    this.db.run('DELETE FROM transactions WHERE id = ?', [id]);
  }

  get(id: string): Transaction | null {
    return this.db.get<Transaction>('SELECT * FROM transactions WHERE id = ?', [id]);
  }

  list(filters: TransactionFilters = {}): Transaction[] {
    const where: string[] = [];
    const params: SqlValue[] = [];
    if (!filters.includeDeleted) {
      where.push('deleted_at IS NULL');
    }
    if (filters.dateFrom !== undefined) {
      where.push('date >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo !== undefined) {
      where.push('date <= ?');
      params.push(filters.dateTo);
    }
    if (filters.accountIds && filters.accountIds.length > 0) {
      where.push(`account_id IN (${placeholders(filters.accountIds.length)})`);
      params.push(...filters.accountIds);
    }
    if (filters.categories && filters.categories.length > 0) {
      where.push(`category IN (${placeholders(filters.categories.length)})`);
      params.push(...filters.categories);
    }
    if (filters.currencies && filters.currencies.length > 0) {
      where.push(`original_currency IN (${placeholders(filters.currencies.length)})`);
      params.push(...filters.currencies);
    }
    if (filters.transferIds && filters.transferIds.length > 0) {
      where.push(`transfer_id IN (${placeholders(filters.transferIds.length)})`);
      params.push(...filters.transferIds);
    }
    if (filters.direction === 'expense') {
      where.push('original_amount < 0');
    } else if (filters.direction === 'income') {
      where.push('original_amount > 0');
    }
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    return this.db.all<Transaction>(
      `SELECT * FROM transactions ${whereClause} ORDER BY date DESC, id DESC`,
      params,
    );
  }
}

function placeholders(n: number): string {
  return Array.from({ length: n }, () => '?').join(', ');
}
