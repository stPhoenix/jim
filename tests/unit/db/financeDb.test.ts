import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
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
  readonly files = new Map<string, ArrayBuffer>();
  readonly dirs = new Set<string>();
  readonly writeCalls: string[] = [];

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
    this.writeCalls.push(path);
    this.files.set(path, data);
  }
}

function makeDb(
  adapter: MemoryBinaryAdapter,
  debounceMs = 2000,
): { db: FinanceDb; sink: MemorySink } {
  const sink = new MemorySink();
  const logger = new Logger({ sink, clock: () => new Date('2026-05-10T12:00:00.000Z') });
  const sqlDb = new SQL.Database();
  sqlDb.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT)');
  const db = new FinanceDb({
    db: sqlDb,
    adapter,
    path: '.jim/finance/db.sqlite',
    logger,
    debounceMs,
  });
  return { db, sink };
}

describe('FinanceDb', () => {
  let adapter: MemoryBinaryAdapter;

  beforeEach(() => {
    vi.useFakeTimers();
    adapter = new MemoryBinaryAdapter();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('run() prepares + frees + marks dirty', () => {
    const { db } = makeDb(adapter);
    db.run('INSERT INTO t (name) VALUES (?)', ['alpha']);

    expect(db.isDirty()).toBe(true);
    const rows = db.all<{ name: string }>('SELECT name FROM t');
    expect(rows).toEqual([{ name: 'alpha' }]);
  });

  it('coalesces multiple mutations within 2s into one writeBinary', async () => {
    const { db } = makeDb(adapter, 2000);
    db.run('INSERT INTO t (name) VALUES (?)', ['a']);
    db.run('INSERT INTO t (name) VALUES (?)', ['b']);
    db.run('INSERT INTO t (name) VALUES (?)', ['c']);

    expect(adapter.writeCalls).toEqual([]);

    await vi.advanceTimersByTimeAsync(2000);
    await Promise.resolve();

    expect(adapter.writeCalls).toEqual(['.jim/finance/db.sqlite']);
    expect(db.isDirty()).toBe(false);
  });

  it('flush() forces an immediate write and clears dirty', async () => {
    const { db } = makeDb(adapter);
    db.run('INSERT INTO t (name) VALUES (?)', ['x']);
    expect(db.isDirty()).toBe(true);

    await db.flush();

    expect(adapter.writeCalls).toEqual(['.jim/finance/db.sqlite']);
    expect(db.isDirty()).toBe(false);
  });

  it('flush() is a no-op when not dirty', async () => {
    const { db } = makeDb(adapter);
    await db.flush();
    expect(adapter.writeCalls).toEqual([]);
  });

  it('close() flushes pending dirty state then closes', async () => {
    const { db } = makeDb(adapter);
    db.run('INSERT INTO t (name) VALUES (?)', ['x']);

    await db.close();

    expect(adapter.writeCalls).toEqual(['.jim/finance/db.sqlite']);
  });

  it('transaction() commits and marks dirty on success', () => {
    const { db } = makeDb(adapter);
    db.transaction(() => {
      db.run('INSERT INTO t (name) VALUES (?)', ['inside']);
    });
    const rows = db.all<{ name: string }>('SELECT name FROM t');
    expect(rows).toEqual([{ name: 'inside' }]);
    expect(db.isDirty()).toBe(true);
  });

  it('transaction() rolls back on throw', () => {
    const { db } = makeDb(adapter);
    expect(() =>
      db.transaction(() => {
        db.run('INSERT INTO t (name) VALUES (?)', ['rolled']);
        throw new Error('boom');
      }),
    ).toThrow('boom');
    const rows = db.all<{ name: string }>('SELECT name FROM t');
    expect(rows).toEqual([]);
  });

  it('get() returns first row or null', () => {
    const { db } = makeDb(adapter);
    expect(db.get('SELECT * FROM t LIMIT 1')).toBeNull();

    db.run('INSERT INTO t (name) VALUES (?)', ['one']);
    expect(db.get<{ name: string }>('SELECT name FROM t')).toEqual({ name: 'one' });
  });

  it('creates the DB directory before writing the blob', async () => {
    const { db } = makeDb(adapter);
    db.run('INSERT INTO t (name) VALUES (?)', ['x']);

    await db.flush();

    expect(adapter.dirs.has('.jim/finance')).toBe(true);
  });
});
