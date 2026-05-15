export interface Transaction {
  readonly id: string;
  readonly date: string;
  readonly original_amount: number;
  readonly original_currency: string;
  readonly description: string;
  readonly category: string;
  readonly account_id: string;
  readonly transaction_id: string | null;
  readonly transfer_id: string | null;
  readonly deleted_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface TransactionInput {
  readonly date: string;
  readonly original_amount: number;
  readonly original_currency: string;
  readonly description: string;
  readonly category: string;
  readonly account_id: string;
  readonly transaction_id?: string | null;
  readonly transfer_id?: string | null;
}

export interface TransactionPatch {
  readonly date?: string;
  readonly description?: string;
  readonly category?: string;
  readonly account_id?: string;
  readonly transaction_id?: string | null;
  readonly transfer_id?: string | null;
}

export type BulkUpdatePatch = Pick<TransactionPatch, 'category' | 'account_id'>;

export type TxnTargetType = 'income' | 'expense';

export interface TransactionFilters {
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly accountIds?: readonly string[];
  readonly categories?: readonly string[];
  readonly currencies?: readonly string[];
  readonly transferIds?: readonly string[];
  readonly includeDeleted?: boolean;
  readonly direction?: 'all' | 'expense' | 'income';
}
