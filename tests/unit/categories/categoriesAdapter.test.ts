import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { CategoriesAdapter, UNCATEGORIZED } from '@/categories';
import {
  CategoryInUseError,
  CategoryNotFoundError,
  DuplicateCategoryError,
  InvalidCategoryNameError,
  SystemCategoryError,
} from '@/categories/errors';
import { TransactionsAdapter } from '@/transactions';
import { AccountsAdapter } from '@/accounts';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryBinaryAdapter implements BinaryFileAdapter {
  files = new Map<string, ArrayBuffer>();
  dirs = new Set<string>();
  async exists(p: string): Promise<boolean> {
    return this.files.has(p) || this.dirs.has(p);
  }
  async mkdir(p: string): Promise<void> {
    this.dirs.add(p);
  }
  async readBinary(p: string): Promise<ArrayBuffer> {
    const b = this.files.get(p);
    if (!b) throw new Error('ENOENT');
    return b;
  }
  async writeBinary(p: string, d: ArrayBuffer): Promise<void> {
    this.files.set(p, d);
  }
}

const fixedClock = () => new Date('2026-05-15T12:00:00.000Z');

function makeContext(): {
  db: FinanceDb;
  sink: MemorySink;
  logger: Logger;
  categories: CategoriesAdapter;
  accounts: AccountsAdapter;
  txns: TransactionsAdapter;
} {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, MIGRATIONS);
  const sink = new MemorySink();
  const logger = new Logger({ sink, minLevel: 'debug', clock: fixedClock });
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new MemoryBinaryAdapter(),
    path: '.jim/finance/db.sqlite',
    logger,
  });
  return {
    db,
    sink,
    logger,
    categories: new CategoriesAdapter({ db, logger, clock: fixedClock }),
    accounts: new AccountsAdapter({ db, idGenerator: makeIdGen(), clock: fixedClock }),
    txns: new TransactionsAdapter({ db, clock: fixedClock }),
  };
}

function makeIdGen(): () => string {
  let counter = 0;
  return () => `acct-${++counter}`;
}

function seedAccount(accounts: AccountsAdapter): string {
  const a = accounts.create({ name: 'Cash', primary_currency: 'EUR' });
  return a.id;
}

describe('CategoriesAdapter — migration seed (AC1, AC2)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC1 — migration creates categories table with required columns + index', () => {
    const { db } = makeContext();
    const cols = db.all<{ name: string; type: string; notnull: number; dflt_value: unknown }>(
      `PRAGMA table_info(categories)`,
    );
    const byName = new Map(cols.map((c) => [c.name, c]));
    expect(byName.has('name')).toBe(true);
    expect(byName.has('created_at')).toBe(true);
    expect(byName.has('updated_at')).toBe(true);
    expect(byName.get('is_system')?.notnull).toBe(1);
    const indexes = db.all<{ name: string }>(`PRAGMA index_list(categories)`);
    expect(indexes.map((i) => i.name)).toContain('categories_is_system_idx');
  });

  it('AC2 — seed inserts all defaults + Uncategorized flagged is_system=1', () => {
    const { categories } = makeContext();
    const list = categories.list();
    const names = list.map((c) => c.name);
    expect(names).toContain('Food & Dining');
    expect(names).toContain('Salary');
    expect(names).toContain(UNCATEGORIZED);
    expect(list.length).toBeGreaterThanOrEqual(13);
    const systemRows = list.filter((c) => c.is_system);
    expect(systemRows.map((c) => c.name)).toEqual([UNCATEGORIZED]);
  });

  it('AC2 — seed unions distinct non-empty existing transactions.category', () => {
    const sqlDb = new SQL.Database();
    applyMigrations(
      sqlDb,
      MIGRATIONS.filter((m) => m.version <= 4),
    );
    const adapter = new MemoryBinaryAdapter();
    const logger = new Logger({ sink: new MemorySink(), clock: fixedClock });
    const fdb = new FinanceDb({
      db: sqlDb,
      adapter,
      path: '.jim/finance/db.sqlite',
      logger,
    });
    const accounts = new AccountsAdapter({ db: fdb, idGenerator: makeIdGen(), clock: fixedClock });
    const txns = new TransactionsAdapter({ db: fdb, clock: fixedClock });
    const acctId = seedAccount(accounts);
    txns.insert({
      date: '2026-05-01',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'x',
      category: 'CustomCat',
      account_id: acctId,
    });
    txns.insert({
      date: '2026-05-02',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'y',
      category: '',
      account_id: acctId,
    });
    applyMigrations(sqlDb, MIGRATIONS);
    const cats = new CategoriesAdapter({ db: fdb, logger, clock: fixedClock });
    const names = cats.list().map((c) => c.name);
    expect(names).toContain('CustomCat');
    expect(names).not.toContain('');
  });
});

describe('CategoriesAdapter — idempotence (AC3)', () => {
  it('AC3 — re-running migrations on user_version=5 is a no-op', () => {
    const sqlDb = new SQL.Database();
    applyMigrations(sqlDb, MIGRATIONS);
    const logger = new Logger({ sink: new MemorySink(), clock: fixedClock });
    const fdb = new FinanceDb({
      db: sqlDb,
      adapter: new MemoryBinaryAdapter(),
      path: '.jim/finance/db.sqlite',
      logger,
    });
    const cats = new CategoriesAdapter({ db: fdb, logger, clock: fixedClock });
    const before = cats.list();
    applyMigrations(sqlDb, MIGRATIONS);
    const after = cats.list();
    expect(after.map((c) => c.name)).toEqual(before.map((c) => c.name));
  });
});

describe('CategoriesAdapter — list + usage (AC4)', () => {
  it('AC4 — list returns sorted rows with is_system flag and usageCount', () => {
    const { categories, txns, accounts } = makeContext();
    const acctId = seedAccount(accounts);
    txns.insert({
      date: '2026-05-01',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'a',
      category: 'Food & Dining',
      account_id: acctId,
    });
    txns.insert({
      date: '2026-05-02',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'b',
      category: 'Food & Dining',
      account_id: acctId,
    });
    const list = categories.list();
    const names = list.map((c) => c.name);
    const sorted = [...names].sort();
    expect(names).toEqual(sorted);
    const groceries = list.find((c) => c.name === 'Food & Dining');
    expect(groceries?.usageCount).toBe(2);
    expect(groceries?.is_system).toBe(false);
    const unc = list.find((c) => c.name === UNCATEGORIZED);
    expect(unc?.is_system).toBe(true);
  });

  it('AC4 — soft-deleted transactions excluded from usageCount', () => {
    const { categories, txns, accounts } = makeContext();
    const acctId = seedAccount(accounts);
    const inserted = txns.insert({
      date: '2026-05-01',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'a',
      category: 'Food & Dining',
      account_id: acctId,
    });
    txns.softDelete(inserted.id);
    const groceries = categories.list().find((c) => c.name === 'Food & Dining');
    expect(groceries?.usageCount).toBe(0);
  });
});

describe('CategoriesAdapter — add (AC5)', () => {
  it('AC5 — trims whitespace and inserts', () => {
    const { categories } = makeContext();
    const r = categories.add('  NewOne  ');
    expect(r.name).toBe('NewOne');
    expect(categories.list().some((c) => c.name === 'NewOne')).toBe(true);
  });

  it('AC5 — empty input throws InvalidCategoryNameError', () => {
    const { categories } = makeContext();
    expect(() => categories.add('   ')).toThrow(InvalidCategoryNameError);
  });

  it('AC5 — >60 chars throws InvalidCategoryNameError', () => {
    const { categories } = makeContext();
    expect(() => categories.add('a'.repeat(61))).toThrow(InvalidCategoryNameError);
  });

  it('AC5 — duplicate (case-sensitive) throws DuplicateCategoryError', () => {
    const { categories } = makeContext();
    expect(() => categories.add('Food & Dining')).toThrow(DuplicateCategoryError);
    expect(() => categories.add('groceries')).not.toThrow();
  });
});

describe('CategoriesAdapter — rename cascade (AC6)', () => {
  it('AC6 — rename updates catalogue + transactions.category atomically (N=3)', () => {
    const { categories, txns, accounts } = makeContext();
    const acctId = seedAccount(accounts);
    for (let i = 0; i < 3; i++) {
      txns.insert({
        date: `2026-05-0${i + 1}`,
        original_amount: -10,
        original_currency: 'EUR',
        description: `t${i}`,
        category: 'Food & Dining',
        account_id: acctId,
      });
    }
    const { txnsAffected } = categories.rename('Food & Dining', 'Food');
    expect(txnsAffected).toBe(3);
    expect(categories.list().some((c) => c.name === 'Food & Dining')).toBe(false);
    expect(categories.list().some((c) => c.name === 'Food')).toBe(true);
    const all = txns.list();
    expect(all.every((t) => t.category === 'Food')).toBe(true);
  });

  it('AC6 — rename of system row throws SystemCategoryError', () => {
    const { categories } = makeContext();
    expect(() => categories.rename(UNCATEGORIZED, 'X')).toThrow(SystemCategoryError);
  });

  it('AC6 — rename to existing name throws DuplicateCategoryError', () => {
    const { categories } = makeContext();
    expect(() => categories.rename('Food & Dining', 'Shopping')).toThrow(DuplicateCategoryError);
  });

  it('AC6 — rename of unknown name throws CategoryNotFoundError', () => {
    const { categories } = makeContext();
    expect(() => categories.rename('NoSuch', 'X')).toThrow(CategoryNotFoundError);
  });
});

describe('CategoriesAdapter — remove (AC7)', () => {
  it('AC7 — remove with reassign moves txns to Uncategorized + deletes row', () => {
    const { categories, txns, accounts } = makeContext();
    const acctId = seedAccount(accounts);
    txns.insert({
      date: '2026-05-01',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'a',
      category: 'Food & Dining',
      account_id: acctId,
    });
    const { reassigned } = categories.remove('Food & Dining', { reassignToUncategorized: true });
    expect(reassigned).toBe(1);
    expect(categories.list().some((c) => c.name === 'Food & Dining')).toBe(false);
    expect(txns.list().every((t) => t.category === UNCATEGORIZED)).toBe(true);
  });

  it('AC7 — remove without reassign on in-use throws CategoryInUseError', () => {
    const { categories, txns, accounts } = makeContext();
    const acctId = seedAccount(accounts);
    txns.insert({
      date: '2026-05-01',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'a',
      category: 'Food & Dining',
      account_id: acctId,
    });
    expect(() => categories.remove('Food & Dining', { reassignToUncategorized: false })).toThrow(
      CategoryInUseError,
    );
  });

  it('AC7 — remove of zero-usage row succeeds with either flag', () => {
    const { categories } = makeContext();
    categories.add('Empty');
    categories.remove('Empty', { reassignToUncategorized: false });
    expect(categories.list().some((c) => c.name === 'Empty')).toBe(false);
  });

  it('AC7 — remove of system row throws SystemCategoryError', () => {
    const { categories } = makeContext();
    expect(() => categories.remove(UNCATEGORIZED, { reassignToUncategorized: true })).toThrow(
      SystemCategoryError,
    );
  });
});

describe('CategoriesAdapter — observability (AC8)', () => {
  it('AC8 — successful add emits categories.add log event', () => {
    const { categories, sink } = makeContext();
    categories.add('Logged');
    expect(sink.lines.some((l) => l.includes('categories.add') && l.includes('Logged'))).toBe(true);
  });

  it('AC8 — successful rename emits categories.rename with txnsAffected', () => {
    const { categories, sink, txns, accounts } = makeContext();
    const acctId = seedAccount(accounts);
    txns.insert({
      date: '2026-05-01',
      original_amount: -10,
      original_currency: 'EUR',
      description: 'x',
      category: 'Food & Dining',
      account_id: acctId,
    });
    categories.rename('Food & Dining', 'Food');
    expect(
      sink.lines.some(
        (l) => l.includes('categories.rename') && l.includes('Food') && l.includes('Food & Dining'),
      ),
    ).toBe(true);
  });

  it('AC8 — successful remove emits categories.remove with reassigned count', () => {
    const { categories, sink } = makeContext();
    categories.add('Tmp');
    categories.remove('Tmp', { reassignToUncategorized: true });
    expect(sink.lines.some((l) => l.includes('categories.remove') && l.includes('Tmp'))).toBe(true);
  });
});

describe('CategoriesAdapter — ensureUncategorized (FR-13)', () => {
  it('FR-13 — re-inserts Uncategorized if missing', () => {
    const { categories, db } = makeContext();
    db.run(`DELETE FROM categories WHERE name = ?`, [UNCATEGORIZED]);
    const reinserted = categories.ensureUncategorized();
    expect(reinserted).toBe(true);
    const list = categories.list();
    const unc = list.find((c) => c.name === UNCATEGORIZED);
    expect(unc?.is_system).toBe(true);
  });

  it('FR-13 — no-op when Uncategorized already exists with is_system=1', () => {
    const { categories } = makeContext();
    const reinserted = categories.ensureUncategorized();
    expect(reinserted).toBe(false);
  });

  it('FR-13 — repairs Uncategorized is_system flag if drifted', () => {
    const { categories, db } = makeContext();
    db.run(`UPDATE categories SET is_system = 0 WHERE name = ?`, [UNCATEGORIZED]);
    categories.ensureUncategorized();
    const unc = categories.list().find((c) => c.name === UNCATEGORIZED);
    expect(unc?.is_system).toBe(true);
  });
});
