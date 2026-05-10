import type { Migration } from '@/db/types';

export const ACCOUNTS_MIGRATION: Migration = {
  version: 1,
  up(db) {
    db.exec(`
      CREATE TABLE accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT,
        primary_currency TEXT NOT NULL,
        archived_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX accounts_archived_at_idx ON accounts(archived_at);
    `);
  },
};
