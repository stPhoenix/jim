import type { Migration } from '@/db/types';

export const FX_RATES_MIGRATION: Migration = {
  version: 3,
  up(db) {
    db.exec(`
      CREATE TABLE fx_rates (
        date TEXT NOT NULL,
        base TEXT NOT NULL,
        quote TEXT NOT NULL,
        rate REAL NOT NULL,
        fetched_at TEXT NOT NULL,
        PRIMARY KEY (date, base, quote)
      );
    `);
  },
};
