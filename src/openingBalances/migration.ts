import type { Migration } from '@/db/types';

export const OPENING_BALANCES_MIGRATION: Migration = {
  version: 2,
  up(db) {
    db.exec(`
      CREATE TABLE opening_balances (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        date TEXT NOT NULL,
        amount REAL NOT NULL,
        currency TEXT NOT NULL,
        note TEXT,
        FOREIGN KEY (account_id) REFERENCES accounts(id)
      );
      CREATE INDEX opening_balances_account_date_idx ON opening_balances(account_id, date);
    `);
  },
};
