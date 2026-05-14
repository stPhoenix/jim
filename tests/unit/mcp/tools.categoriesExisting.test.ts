import { describe, expect, it } from 'vitest';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  CATEGORIES_EXISTING_NAME,
  categoriesExistingExec,
  categoriesExistingHandler,
  type CategoriesQueryDb,
} from '@/mcp/tools/categoriesExisting';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

function makeDb(rows: Array<{ category: string | null }>): CategoriesQueryDb & {
  calls: number;
} {
  let calls = 0;
  return {
    get calls() {
      return calls;
    },
    all<T>(_sql: string): T[] {
      calls++;
      return rows as unknown as T[];
    },
  };
}

describe('categories_existing tool', () => {
  it('returns DISTINCT lexicographically; filters NULL/empty', async () => {
    const db = makeDb([
      { category: 'Salary' },
      { category: 'Groceries' },
      { category: 'Groceries' },
      { category: '' },
      { category: null },
      { category: 'Uncategorized' },
    ]);
    const result = await categoriesExistingExec({
      db: async () => db,
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    expect(result.categories).toEqual(['Groceries', 'Salary', 'Uncategorized']);
    expect(db.calls).toBe(1);
  });

  it('empty table → { categories: [] }', async () => {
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
      db: async () => makeDb([{ category: 'A' }, { category: 'B' }]),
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

  it('reflects mutation between adjacent calls', async () => {
    let rows: Array<{ category: string | null }> = [{ category: 'A' }];
    const db: CategoriesQueryDb = {
      all<T>(_sql: string): T[] {
        return rows as unknown as T[];
      },
    };
    const deps = {
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
      db: async () => db,
    };
    const r1 = await categoriesExistingExec(deps);
    expect(r1.categories).toEqual(['A']);
    rows = [{ category: 'A' }, { category: 'B' }];
    const r2 = await categoriesExistingExec(deps);
    expect(r2.categories).toEqual(['A', 'B']);
  });
});
