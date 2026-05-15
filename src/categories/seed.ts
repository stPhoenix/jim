import type { SqlJsDatabase } from '@/db/types';
import defaultCategoriesJson from '@/mcp/prompts/categories.default.json';

export const UNCATEGORIZED = 'Uncategorized';

export const DEFAULT_CATEGORY_NAMES: ReadonlyArray<string> = Object.freeze([
  ...(defaultCategoriesJson as readonly string[]),
]);

export interface SeedClockOptions {
  readonly clock?: () => Date;
}

export function seedCategories(db: SqlJsDatabase, options: SeedClockOptions = {}): void {
  const clock = options.clock ?? (() => new Date());
  const now = clock().toISOString();

  const inUse = collectDistinctTxnCategories(db);
  const union = new Set<string>(DEFAULT_CATEGORY_NAMES);
  for (const name of inUse) union.add(name);
  union.add(UNCATEGORIZED);

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO categories (name, created_at, updated_at, is_system)
     VALUES (?, ?, ?, ?)`,
  );
  try {
    for (const name of union) {
      const isSystem = name === UNCATEGORIZED ? 1 : 0;
      insertStmt.run([name, now, now, isSystem]);
      insertStmt.reset();
    }
  } finally {
    insertStmt.free();
  }
  ensureUncategorizedFlag(db, now);
}

export function ensureUncategorizedPresent(
  db: SqlJsDatabase,
  options: SeedClockOptions = {},
): boolean {
  const exists = db.exec(`SELECT name FROM categories WHERE name = '${UNCATEGORIZED}'`);
  if (exists[0]?.values?.length) {
    ensureUncategorizedFlag(db, (options.clock ?? (() => new Date()))().toISOString());
    return false;
  }
  const now = (options.clock ?? (() => new Date()))().toISOString();
  const stmt = db.prepare(
    `INSERT INTO categories (name, created_at, updated_at, is_system) VALUES (?, ?, ?, 1)`,
  );
  try {
    stmt.run([UNCATEGORIZED, now, now]);
  } finally {
    stmt.free();
  }
  return true;
}

function collectDistinctTxnCategories(db: SqlJsDatabase): string[] {
  const tablesResult = db.exec(
    `SELECT name FROM sqlite_master WHERE type='table' AND name='transactions'`,
  );
  if (!tablesResult[0]?.values?.length) return [];
  const result = db.exec(
    `SELECT DISTINCT category FROM transactions WHERE category IS NOT NULL AND category <> ''`,
  );
  const rows = result[0]?.values ?? [];
  const names: string[] = [];
  for (const row of rows) {
    const v = row[0];
    if (typeof v === 'string' && v.length > 0) names.push(v);
  }
  return names;
}

function ensureUncategorizedFlag(db: SqlJsDatabase, now: string): void {
  const stmt = db.prepare(
    `UPDATE categories SET is_system = 1, updated_at = ?
     WHERE name = ? AND is_system <> 1`,
  );
  try {
    stmt.run([now, UNCATEGORIZED]);
  } finally {
    stmt.free();
  }
}
