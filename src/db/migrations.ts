import type { Logger } from '@/logging/logger';
import type { Migration, SqlJsDatabase } from '@/db/types';
import { ACCOUNTS_MIGRATION } from '@/accounts/migration';
import { OPENING_BALANCES_MIGRATION } from '@/openingBalances/migration';
import { FX_RATES_MIGRATION } from '@/fx/cacheMigration';
import { TRANSACTIONS_MIGRATION } from '@/transactions/migration';
import { CATEGORIES_MIGRATION } from '@/categories/migration';

export const MIGRATIONS: readonly Migration[] = [
  ACCOUNTS_MIGRATION,
  OPENING_BALANCES_MIGRATION,
  FX_RATES_MIGRATION,
  TRANSACTIONS_MIGRATION,
  CATEGORIES_MIGRATION,
];

export function readUserVersion(db: SqlJsDatabase): number {
  const result = db.exec('PRAGMA user_version');
  const row = result[0]?.values?.[0];
  const value = row?.[0];
  return typeof value === 'number' ? value : 0;
}

export function applyMigrations(
  db: SqlJsDatabase,
  migrations: readonly Migration[],
  logger?: Logger,
): number {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.version === sorted[i - 1]!.version) {
      throw new Error(`duplicate migration version ${sorted[i]!.version}`);
    }
  }
  const current = readUserVersion(db);
  const pending = sorted.filter((m) => m.version > current);
  if (pending.length === 0) {
    logger?.debug('db.migrate.skip', { current });
    return current;
  }
  db.exec('BEGIN');
  try {
    for (const m of pending) {
      m.up(db);
    }
    const last = pending[pending.length - 1]!.version;
    db.exec(`PRAGMA user_version = ${last}`);
    db.exec('COMMIT');
    logger?.info('db.migrate', { from: current, to: last, count: pending.length });
    return last;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
