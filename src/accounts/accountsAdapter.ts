import type { FinanceDb } from '@/db/financeDb';
import type { Account, CreateAccountInput, ListAccountsOptions } from '@/accounts/types';

export interface AccountsAdapterOptions {
  readonly db: FinanceDb;
  readonly idGenerator?: () => string;
  readonly clock?: () => Date;
}

export class AccountsAdapter {
  private readonly db: FinanceDb;
  private readonly idGen: () => string;
  private readonly clock: () => Date;

  constructor(options: AccountsAdapterOptions) {
    this.db = options.db;
    this.idGen = options.idGenerator ?? defaultIdGenerator;
    this.clock = options.clock ?? (() => new Date());
  }

  create(input: CreateAccountInput): Account {
    const now = this.clock().toISOString();
    const id = this.idGen();
    this.db.run(
      'INSERT INTO accounts (id, name, color, primary_currency, archived_at, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [id, input.name, input.color ?? null, input.primary_currency, now, now],
    );
    return {
      id,
      name: input.name,
      color: input.color ?? null,
      primary_currency: input.primary_currency,
      archived_at: null,
      created_at: now,
      updated_at: now,
    };
  }

  rename(id: string, name: string): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE accounts SET name = ?, updated_at = ? WHERE id = ?', [name, now, id]);
  }

  setColor(id: string, color: string | null): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE accounts SET color = ?, updated_at = ? WHERE id = ?', [color, now, id]);
  }

  setPrimaryCurrency(id: string, currency: string): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE accounts SET primary_currency = ?, updated_at = ? WHERE id = ?', [
      currency,
      now,
      id,
    ]);
  }

  archive(id: string): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE accounts SET archived_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
  }

  unarchive(id: string): void {
    const now = this.clock().toISOString();
    this.db.run('UPDATE accounts SET archived_at = NULL, updated_at = ? WHERE id = ?', [now, id]);
  }

  list(options: ListAccountsOptions = {}): Account[] {
    if (options.includeArchived) {
      return this.db.all<Account>('SELECT * FROM accounts ORDER BY name');
    }
    return this.db.all<Account>('SELECT * FROM accounts WHERE archived_at IS NULL ORDER BY name');
  }

  get(id: string): Account | null {
    return this.db.get<Account>('SELECT * FROM accounts WHERE id = ?', [id]);
  }

  findByName(name: string): Account | null {
    return this.db.get<Account>(
      'SELECT * FROM accounts WHERE name = ? AND archived_at IS NULL LIMIT 1',
      [name],
    );
  }
}

function defaultIdGenerator(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `acct-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}
