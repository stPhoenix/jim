import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { loadFinanceDb, resetSqlJsCacheForTests } from '@/db/loadFinanceDb';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter, Migration } from '@/db/types';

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
  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }
  async readBinary(path: string): Promise<ArrayBuffer> {
    const buf = this.files.get(path);
    if (!buf) throw new Error(`ENOENT ${path}`);
    return buf;
  }
  async writeBinary(path: string, data: ArrayBuffer): Promise<void> {
    this.files.set(path, data);
  }
}

function logger(): Logger {
  return new Logger({ sink: new MemorySink(), clock: () => new Date('2026-05-10T12:00:00.000Z') });
}

afterEach(() => {
  resetSqlJsCacheForTests();
});

describe('loadFinanceDb', () => {
  it('creates a fresh DB when no blob exists, applies migrations, and persists on flush', async () => {
    const adapter = new MemoryBinaryAdapter();
    const migrations: Migration[] = [
      { version: 1, up: (d) => d.exec('CREATE TABLE t (id INTEGER)') },
    ];

    const db = await loadFinanceDb({
      adapter,
      path: '.jim/finance/db.sqlite',
      logger: logger(),
      migrations,
    });
    db.run('INSERT INTO t VALUES (?)', [42]);
    await db.flush();

    expect(adapter.files.has('.jim/finance/db.sqlite')).toBe(true);
    const blob = adapter.files.get('.jim/finance/db.sqlite')!;
    const reopened = new SQL.Database(new Uint8Array(blob));
    const rows = reopened.exec('SELECT id FROM t');
    expect(rows[0]?.values).toEqual([[42]]);
    reopened.close();
  });

  it('reopens an existing blob and re-applies pending migrations only', async () => {
    const adapter = new MemoryBinaryAdapter();
    const callsRound1: number[] = [];
    const m1: Migration[] = [
      {
        version: 1,
        up: (d) => {
          callsRound1.push(1);
          d.exec('CREATE TABLE t (id INTEGER)');
        },
      },
    ];

    const first = await loadFinanceDb({
      adapter,
      path: '.jim/finance/db.sqlite',
      logger: logger(),
      migrations: m1,
    });
    first.run('INSERT INTO t VALUES (?)', [1]);
    await first.flush();
    await first.close();

    const callsRound2: number[] = [];
    const m2: Migration[] = [
      {
        version: 1,
        up: (d) => {
          callsRound2.push(1);
          d.exec('CREATE TABLE t (id INTEGER)');
        },
      },
      {
        version: 2,
        up: (d) => {
          callsRound2.push(2);
          d.exec('CREATE TABLE u (id INTEGER)');
        },
      },
    ];

    const second = await loadFinanceDb({
      adapter,
      path: '.jim/finance/db.sqlite',
      logger: logger(),
      migrations: m2,
    });

    expect(callsRound2).toEqual([2]);
    const rows = second.all<{ id: number }>('SELECT id FROM t');
    expect(rows).toEqual([{ id: 1 }]);
    await second.close();
  });
});
