import type { CategoriesAdapter } from '@/categories/categoriesAdapter';
import {
  CategoryInUseError,
  CategoryNotFoundError,
  DuplicateCategoryError,
  InvalidCategoryNameError,
  SystemCategoryError,
} from '@/categories/errors';
import type { ListedCategory, RemoveOptions } from '@/categories/types';
import { UNCATEGORIZED } from '@/categories/seed';

export interface FakeCategoryRow {
  readonly name: string;
  readonly is_system?: boolean;
  readonly usageCount?: number;
}

export interface FakeCategoriesAdapterOptions {
  readonly rows?: ReadonlyArray<FakeCategoryRow>;
  readonly failOnAdd?: 'duplicate' | 'too-long' | 'empty';
  readonly failOnRename?: 'duplicate' | 'system' | 'not-found';
  readonly failOnRemove?: 'system' | 'in-use';
}

export class FakeCategoriesAdapter {
  private map: Map<string, ListedCategory>;
  readonly options: FakeCategoriesAdapterOptions;

  constructor(options: FakeCategoriesAdapterOptions = {}) {
    this.options = options;
    const now = '2026-05-15T00:00:00.000Z';
    const seeded: FakeCategoryRow[] = options.rows
      ? [...options.rows]
      : [
          { name: 'Groceries', usageCount: 312 },
          { name: 'Restaurants', usageCount: 87 },
          { name: 'Salary', usageCount: 12 },
          { name: 'Rent', usageCount: 0 },
          { name: UNCATEGORIZED, is_system: true, usageCount: 4 },
        ];
    this.map = new Map(
      seeded
        .map<ListedCategory>((row) => ({
          name: row.name,
          is_system: row.is_system ?? row.name === UNCATEGORIZED,
          usageCount: row.usageCount ?? 0,
          created_at: now,
          updated_at: now,
        }))
        .map((r) => [r.name, r]),
    );
  }

  list(): ListedCategory[] {
    return [...this.map.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  }

  get(name: string): ListedCategory | null {
    return this.map.get(name) ?? null;
  }

  usageCount(name: string): number {
    return this.map.get(name)?.usageCount ?? 0;
  }

  add(rawName: string): ListedCategory {
    const trimmed = rawName.trim();
    if (this.options.failOnAdd === 'empty' || trimmed.length === 0) {
      throw new InvalidCategoryNameError(rawName, 'empty');
    }
    if (this.options.failOnAdd === 'too-long' || trimmed.length > 60) {
      throw new InvalidCategoryNameError(trimmed, 'too-long');
    }
    if (this.options.failOnAdd === 'duplicate' || this.map.has(trimmed)) {
      throw new DuplicateCategoryError(trimmed);
    }
    const now = new Date().toISOString();
    const row: ListedCategory = {
      name: trimmed,
      is_system: false,
      usageCount: 0,
      created_at: now,
      updated_at: now,
    };
    this.map.set(trimmed, row);
    return row;
  }

  rename(oldName: string, newName: string): { txnsAffected: number } {
    const existing = this.map.get(oldName);
    if (!existing || this.options.failOnRename === 'not-found') {
      throw new CategoryNotFoundError(oldName);
    }
    if (this.options.failOnRename === 'system' || existing.is_system) {
      throw new SystemCategoryError(oldName);
    }
    const next = newName.trim();
    if (this.options.failOnRename === 'duplicate' || this.map.has(next)) {
      throw new DuplicateCategoryError(next);
    }
    this.map.delete(oldName);
    this.map.set(next, { ...existing, name: next, updated_at: new Date().toISOString() });
    return { txnsAffected: existing.usageCount };
  }

  remove(name: string, opts: RemoveOptions): { reassigned: number } {
    const existing = this.map.get(name);
    if (!existing) throw new CategoryNotFoundError(name);
    if (this.options.failOnRemove === 'system' || existing.is_system) {
      throw new SystemCategoryError(name);
    }
    if (
      this.options.failOnRemove === 'in-use' ||
      (existing.usageCount > 0 && !opts.reassignToUncategorized)
    ) {
      throw new CategoryInUseError(name, existing.usageCount);
    }
    const reassigned = opts.reassignToUncategorized ? existing.usageCount : 0;
    if (reassigned > 0) {
      const unc = this.map.get(UNCATEGORIZED);
      if (unc) {
        this.map.set(UNCATEGORIZED, { ...unc, usageCount: unc.usageCount + reassigned });
      }
    }
    this.map.delete(name);
    return { reassigned };
  }

  ensureUncategorized(): boolean {
    if (this.map.has(UNCATEGORIZED)) return false;
    const now = new Date().toISOString();
    this.map.set(UNCATEGORIZED, {
      name: UNCATEGORIZED,
      is_system: true,
      usageCount: 0,
      created_at: now,
      updated_at: now,
    });
    return true;
  }
}

export function asCategoriesAdapter(fake: FakeCategoriesAdapter): CategoriesAdapter {
  return fake as unknown as CategoriesAdapter;
}

export const POPULATED_ROWS: ReadonlyArray<FakeCategoryRow> = [
  { name: 'Groceries', usageCount: 312 },
  { name: 'Restaurants', usageCount: 87 },
  { name: 'Rent', usageCount: 0 },
  { name: 'Salary', usageCount: 12 },
  { name: 'Transport', usageCount: 41 },
  { name: UNCATEGORIZED, is_system: true, usageCount: 4 },
];

export const EMPTY_ROWS: ReadonlyArray<FakeCategoryRow> = [
  { name: UNCATEGORIZED, is_system: true, usageCount: 0 },
];

export function buildLargeRows(n: number): FakeCategoryRow[] {
  const rows: FakeCategoryRow[] = [];
  for (let i = 0; i < n; i++) {
    rows.push({ name: `Category ${String(i).padStart(3, '0')}`, usageCount: (i * 7) % 50 });
  }
  rows.push({ name: UNCATEGORIZED, is_system: true, usageCount: 3 });
  return rows;
}
