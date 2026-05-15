import { describe, expect, it } from 'vitest';
import {
  FakeCategoriesAdapter,
  POPULATED_ROWS,
  EMPTY_ROWS,
} from '@/testing/categoryAdapterFixtures';
import {
  CategoryInUseError,
  DuplicateCategoryError,
  SystemCategoryError,
} from '@/categories/errors';
import { UNCATEGORIZED } from '@/categories/seed';

describe('FakeCategoriesAdapter — drives panel logic deterministically', () => {
  it('list() returns rows sorted lexicographically', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    const names = fake.list().map((r) => r.name);
    expect(names).toEqual([...names].sort());
  });

  it('add() inserts a row and bumps list length', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    const before = fake.list().length;
    fake.add('NewCat');
    expect(fake.list().length).toBe(before + 1);
  });

  it('add() rejects duplicates', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    expect(() => fake.add('Groceries')).toThrow(DuplicateCategoryError);
  });

  it('rename() updates the row name and removes the old key', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    const { txnsAffected } = fake.rename('Groceries', 'Food');
    expect(txnsAffected).toBe(312);
    expect(fake.list().some((r) => r.name === 'Groceries')).toBe(false);
    expect(fake.list().some((r) => r.name === 'Food')).toBe(true);
  });

  it('rename() rejects system rows', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    expect(() => fake.rename(UNCATEGORIZED, 'X')).toThrow(SystemCategoryError);
  });

  it('remove with reassign reassigns into Uncategorized usage', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    const result = fake.remove('Groceries', { reassignToUncategorized: true });
    expect(result.reassigned).toBe(312);
    expect(fake.list().some((r) => r.name === 'Groceries')).toBe(false);
    const unc = fake.list().find((r) => r.name === UNCATEGORIZED);
    expect(unc?.usageCount).toBeGreaterThanOrEqual(316);
  });

  it('remove without reassign throws on in-use', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    expect(() => fake.remove('Groceries', { reassignToUncategorized: false })).toThrow(
      CategoryInUseError,
    );
  });

  it('remove of zero-usage row succeeds without reassign', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    fake.remove('Rent', { reassignToUncategorized: false });
    expect(fake.list().some((r) => r.name === 'Rent')).toBe(false);
  });

  it('remove rejects system rows even with reassign', () => {
    const fake = new FakeCategoriesAdapter({ rows: POPULATED_ROWS });
    expect(() => fake.remove(UNCATEGORIZED, { reassignToUncategorized: true })).toThrow(
      SystemCategoryError,
    );
  });

  it('empty rows preserves Uncategorized as system', () => {
    const fake = new FakeCategoriesAdapter({ rows: EMPTY_ROWS });
    const list = fake.list();
    expect(list).toHaveLength(1);
    expect(list[0]!.is_system).toBe(true);
  });

  it('ensureUncategorized inserts when missing', () => {
    const fake = new FakeCategoriesAdapter({ rows: [{ name: 'X' }] });
    expect(fake.ensureUncategorized()).toBe(true);
    expect(fake.list().some((r) => r.name === UNCATEGORIZED)).toBe(true);
  });
});
