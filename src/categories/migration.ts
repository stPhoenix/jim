import type { Migration } from '@/db/types';
import { seedCategories } from '@/categories/seed';

export const CATEGORIES_MIGRATION: Migration = {
  version: 5,
  up(db) {
    db.exec(`
      CREATE TABLE categories (
        name TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        is_system INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX categories_is_system_idx ON categories(is_system);
    `);
    seedCategories(db);
  },
};
