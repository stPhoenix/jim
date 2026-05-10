import type { Migration } from '@/db/types';

export const TRANSACTIONS_MIGRATION: Migration = {
  version: 4,
  up(db) {
    db.exec(`
      CREATE TABLE transactions (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        original_amount REAL NOT NULL,
        original_currency TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        account_id TEXT NOT NULL,
        transaction_id TEXT,
        transfer_id TEXT,
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id)
      );
      CREATE INDEX txns_date_idx ON transactions(date);
      CREATE INDEX txns_account_idx ON transactions(account_id);
      CREATE INDEX txns_category_idx ON transactions(category);
      CREATE INDEX txns_deleted_at_idx ON transactions(deleted_at);
      CREATE INDEX txns_transfer_id_idx ON transactions(transfer_id);
      CREATE UNIQUE INDEX txns_transaction_id_unique
        ON transactions(transaction_id) WHERE transaction_id IS NOT NULL;
    `);
  },
};
