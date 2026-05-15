import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  CATEGORIES_EXISTING_NAME,
  categoriesExistingExec,
  categoriesExistingConfig,
  categoriesExistingHandler,
  type CategoriesQueryDb,
} from '@/mcp/tools/categoriesExisting';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { CategoriesAdapter, DEFAULT_CATEGORY_NAMES, UNCATEGORIZED } from '@/categories';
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
  async exists(p: string): Promise<boolean> {
    return this.files.has(p);
  }
  async mkdir(): Promise<void> {}
  async readBinary(p: string): Promise<ArrayBuffer> {
    const b = this.files.get(p);
    if (!b) throw new Error('ENOENT');
    return b;
  }
  async writeBinary(p: string, d: ArrayBuffer): Promise<void> {
    this.files.set(p, d);
  }
}

function makeDb(rows: ReadonlyArray<{ name: string }>): CategoriesQueryDb & {
  calls: number;
} {
  let calls = 0;
  return {
    get calls() {
      return calls;
    },
    list() {
      calls++;
      return rows;
    },
  };
}

function makeRealCategoriesAdapter(): CategoriesAdapter {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, MIGRATIONS);
  const logger = new Logger({ sink: new MemorySink(), minLevel: 'info' });
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new MemoryBinaryAdapter(),
    path: '.jim/finance/db.sqlite',
    logger,
  });
  return new CategoriesAdapter({ db, logger });
}

describe('categories_existing tool', () => {
  it('returns names lexicographically; filters NULL/empty', async () => {
    const db = makeDb([
      { name: 'Salary' },
      { name: 'Groceries' },
      { name: 'Groceries' },
      { name: '' },
      { name: 'Uncategorized' },
    ]);
    const result = await categoriesExistingExec({
      db: async () => db,
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    expect(result.categories).toEqual(['Groceries', 'Salary', 'Uncategorized']);
    expect(db.calls).toBe(1);
  });

  it('AC2 — fresh vault (no transactions) returns all bundled defaults including Uncategorized', async () => {
    const adapter = makeRealCategoriesAdapter();
    const result = await categoriesExistingExec({
      db: async () => adapter,
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    expect(result.categories.length).toBeGreaterThanOrEqual(DEFAULT_CATEGORY_NAMES.length);
    expect(result.categories).toContain(UNCATEGORIZED);
    expect(result.categories).toContain('Food & Dining');
    const sorted = [...result.categories].sort();
    expect(result.categories).toEqual(sorted);
  });

  it('AC1 — does not read transactions.category (catalogue source only)', async () => {
    const adapter = makeRealCategoriesAdapter();
    adapter.add('XCustom');
    const result = await categoriesExistingExec({
      db: async () => adapter,
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    expect(result.categories).toContain('XCustom');
  });

  it('empty list → { categories: [] }', async () => {
    const db = makeDb([]);
    const result = await categoriesExistingExec({
      db: async () => db,
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    expect(result.categories).toEqual([]);
  });

  it('handler logs invoke.start + invoke.ok and returns structured content', async () => {
    const sink = new MemorySink();
    const mcpLog = new McpLog(new Logger({ sink, minLevel: 'info' }));
    const handler = categoriesExistingHandler({
      mcpLog,
      db: async () => makeDb([{ name: 'A' }, { name: 'B' }]),
    });
    const out = (await handler()) as { structuredContent: { categories: string[] } };
    expect(out.structuredContent.categories).toEqual(['A', 'B']);
    await new Promise((r) => setImmediate(r));
    const events = sink.lines.map((l) => l.trim().split(' ')[2]);
    expect(events).toContain('mcp.tool.invoke.start');
    expect(events).toContain('mcp.tool.invoke.ok');
  });

  it('tool name is "categories_existing"', () => {
    expect(CATEGORIES_EXISTING_NAME).toBe('categories_existing');
  });

  it('AC4 — description string reflects catalogue source', () => {
    const cfg = categoriesExistingConfig();
    expect(cfg.description).toBe(
      'Returns the user-managed category catalogue (lexicographically sorted). Always includes the bundled defaults plus any user-added categories.',
    );
  });

  it('AC5 — read does not dirty the DB', async () => {
    const sqlDb = new SQL.Database();
    applyMigrations(sqlDb, MIGRATIONS);
    const logger = new Logger({ sink: new MemorySink(), minLevel: 'info' });
    const db = new FinanceDb({
      db: sqlDb,
      adapter: new MemoryBinaryAdapter(),
      path: '.jim/finance/db.sqlite',
      logger,
    });
    await db.flush();
    expect(db.isDirty()).toBe(false);
    const adapter = new CategoriesAdapter({ db, logger });
    await categoriesExistingExec({
      db: async () => adapter,
      mcpLog: new McpLog(logger),
    });
    expect(db.isDirty()).toBe(false);
  });

  it('reflects mutation between adjacent calls', async () => {
    const adapter = makeRealCategoriesAdapter();
    const deps = {
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
      db: async () => adapter,
    };
    const r1 = await categoriesExistingExec(deps);
    expect(r1.categories).not.toContain('NewCat');
    adapter.add('NewCat');
    const r2 = await categoriesExistingExec(deps);
    expect(r2.categories).toContain('NewCat');
  });
});
