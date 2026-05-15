import type { FinanceDb } from '@/db/financeDb';
import type { Logger } from '@/logging/logger';
import {
  CategoryInUseError,
  CategoryNotFoundError,
  DuplicateCategoryError,
  InvalidCategoryNameError,
  SystemCategoryError,
} from '@/categories/errors';
import type { CategoryRow, ListedCategory, RemoveOptions } from '@/categories/types';
import { UNCATEGORIZED } from '@/categories/seed';

export const CATEGORY_NAME_MAX = 60;

export interface CategoriesAdapterOptions {
  readonly db: FinanceDb;
  readonly logger?: Logger;
  readonly clock?: () => Date;
}

export class CategoriesAdapter {
  private readonly db: FinanceDb;
  private readonly logger: Logger | null;
  private readonly clock: () => Date;

  constructor(options: CategoriesAdapterOptions) {
    this.db = options.db;
    this.logger = options.logger ?? null;
    this.clock = options.clock ?? (() => new Date());
  }

  list(): ListedCategory[] {
    const rows = this.db.all<CategoryRow & { usage_count: number }>(
      `SELECT c.name,
              c.created_at,
              c.updated_at,
              c.is_system,
              (SELECT COUNT(*) FROM transactions t
                 WHERE t.category = c.name AND t.deleted_at IS NULL) AS usage_count
         FROM categories c
         ORDER BY c.name`,
    );
    return rows.map((r) => ({
      name: r.name,
      is_system: r.is_system === 1,
      usageCount: Number(r.usage_count ?? 0),
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  }

  get(name: string): ListedCategory | null {
    const r = this.db.get<CategoryRow & { usage_count: number }>(
      `SELECT c.name,
              c.created_at,
              c.updated_at,
              c.is_system,
              (SELECT COUNT(*) FROM transactions t
                 WHERE t.category = c.name AND t.deleted_at IS NULL) AS usage_count
         FROM categories c
         WHERE c.name = ?`,
      [name],
    );
    if (!r) return null;
    return {
      name: r.name,
      is_system: r.is_system === 1,
      usageCount: Number(r.usage_count ?? 0),
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  }

  ensureUncategorized(): boolean {
    const row = this.db.get<{ name: string; is_system: number }>(
      `SELECT name, is_system FROM categories WHERE name = ?`,
      [UNCATEGORIZED],
    );
    const now = this.clock().toISOString();
    if (row) {
      if (row.is_system !== 1) {
        this.db.run(`UPDATE categories SET is_system = 1, updated_at = ? WHERE name = ?`, [
          now,
          UNCATEGORIZED,
        ]);
        this.logger?.info('categories.system.repair', { name: UNCATEGORIZED });
      }
      return false;
    }
    this.db.run(
      `INSERT INTO categories (name, created_at, updated_at, is_system) VALUES (?, ?, ?, 1)`,
      [UNCATEGORIZED, now, now],
    );
    this.logger?.info('categories.system.reinsert', { name: UNCATEGORIZED });
    return true;
  }

  usageCount(name: string): number {
    const row = this.db.get<{ n: number }>(
      `SELECT COUNT(*) AS n FROM transactions WHERE category = ? AND deleted_at IS NULL`,
      [name],
    );
    return Number(row?.n ?? 0);
  }

  add(rawName: string): ListedCategory {
    const name = validateName(rawName);
    if (this.exists(name)) throw new DuplicateCategoryError(name);
    const now = this.clock().toISOString();
    this.db.run(
      `INSERT INTO categories (name, created_at, updated_at, is_system) VALUES (?, ?, ?, 0)`,
      [name, now, now],
    );
    this.logger?.info('categories.add', { name });
    return {
      name,
      is_system: false,
      usageCount: 0,
      created_at: now,
      updated_at: now,
    };
  }

  rename(oldName: string, rawNewName: string): { txnsAffected: number } {
    const existing = this.getRow(oldName);
    if (!existing) throw new CategoryNotFoundError(oldName);
    if (existing.is_system === 1) throw new SystemCategoryError(oldName);
    const newName = validateName(rawNewName);
    if (newName === oldName) return { txnsAffected: 0 };
    if (this.exists(newName)) throw new DuplicateCategoryError(newName);

    const now = this.clock().toISOString();
    const txnsAffected = this.db.transaction(() => {
      this.db.run(`UPDATE categories SET name = ?, updated_at = ? WHERE name = ?`, [
        newName,
        now,
        oldName,
      ]);
      const before = this.usageCount(oldName);
      this.db.run(`UPDATE transactions SET category = ?, updated_at = ? WHERE category = ?`, [
        newName,
        now,
        oldName,
      ]);
      return before;
    });
    this.logger?.info('categories.rename', { from: oldName, to: newName, txnsAffected });
    return { txnsAffected };
  }

  remove(name: string, options: RemoveOptions): { reassigned: number } {
    const existing = this.getRow(name);
    if (!existing) throw new CategoryNotFoundError(name);
    if (existing.is_system === 1) throw new SystemCategoryError(name);
    const usage = this.usageCount(name);
    if (!options.reassignToUncategorized && usage > 0) {
      throw new CategoryInUseError(name, usage);
    }
    const now = this.clock().toISOString();
    const reassigned = this.db.transaction(() => {
      let affected = 0;
      if (usage > 0 && options.reassignToUncategorized) {
        this.db.run(`UPDATE transactions SET category = ?, updated_at = ? WHERE category = ?`, [
          UNCATEGORIZED,
          now,
          name,
        ]);
        affected = usage;
      }
      this.db.run(`DELETE FROM categories WHERE name = ?`, [name]);
      return affected;
    });
    this.logger?.info('categories.remove', { name, reassigned });
    return { reassigned };
  }

  private exists(name: string): boolean {
    return (
      this.db.get<{ name: string }>(`SELECT name FROM categories WHERE name = ?`, [name]) !== null
    );
  }

  private getRow(name: string): CategoryRow | null {
    return this.db.get<CategoryRow>(`SELECT * FROM categories WHERE name = ?`, [name]);
  }
}

function validateName(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) throw new InvalidCategoryNameError(raw, 'empty');
  if (trimmed.length > CATEGORY_NAME_MAX) throw new InvalidCategoryNameError(trimmed, 'too-long');
  return trimmed;
}
