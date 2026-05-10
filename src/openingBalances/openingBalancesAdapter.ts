import type { FinanceDb } from '@/db/financeDb';
import type {
  OpeningBalance,
  OpeningBalanceInput,
  OpeningBalancePatch,
} from '@/openingBalances/types';

export interface OpeningBalancesAdapterOptions {
  readonly db: FinanceDb;
  readonly idGenerator?: () => string;
}

export class OpeningBalancesAdapter {
  private readonly db: FinanceDb;
  private readonly idGen: () => string;

  constructor(options: OpeningBalancesAdapterOptions) {
    this.db = options.db;
    this.idGen = options.idGenerator ?? defaultIdGenerator;
  }

  add(accountId: string, entry: OpeningBalanceInput): OpeningBalance {
    const id = this.idGen();
    const note = entry.note ?? null;
    this.db.run(
      'INSERT INTO opening_balances (id, account_id, date, amount, currency, note) VALUES (?, ?, ?, ?, ?, ?)',
      [id, accountId, entry.date, entry.amount, entry.currency, note],
    );
    return {
      id,
      account_id: accountId,
      date: entry.date,
      amount: entry.amount,
      currency: entry.currency,
      note,
    };
  }

  edit(id: string, patch: OpeningBalancePatch): void {
    const fields: string[] = [];
    const params: (string | number | null)[] = [];
    if (patch.date !== undefined) {
      fields.push('date = ?');
      params.push(patch.date);
    }
    if (patch.amount !== undefined) {
      fields.push('amount = ?');
      params.push(patch.amount);
    }
    if (patch.currency !== undefined) {
      fields.push('currency = ?');
      params.push(patch.currency);
    }
    if (patch.note !== undefined) {
      fields.push('note = ?');
      params.push(patch.note);
    }
    if (fields.length === 0) return;
    params.push(id);
    this.db.run(`UPDATE opening_balances SET ${fields.join(', ')} WHERE id = ?`, params);
  }

  delete(id: string): void {
    this.db.run('DELETE FROM opening_balances WHERE id = ?', [id]);
  }

  list(accountId: string): OpeningBalance[] {
    return this.db.all<OpeningBalance>(
      'SELECT * FROM opening_balances WHERE account_id = ? ORDER BY date ASC',
      [accountId],
    );
  }
}

function defaultIdGenerator(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ob-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}
