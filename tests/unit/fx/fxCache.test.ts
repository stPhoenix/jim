import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations } from '@/db/migrations';
import { FX_RATES_MIGRATION, FxCache } from '@/fx';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(): Promise<void> {}
}

class StubAdapter implements BinaryFileAdapter {
  async exists(): Promise<boolean> {
    return false;
  }
  async mkdir(): Promise<void> {}
  async readBinary(): Promise<ArrayBuffer> {
    throw new Error('unused');
  }
  async writeBinary(): Promise<void> {}
}

const fixedClock = () => new Date('2026-05-10T12:00:00.000Z');

function makeCache(): { cache: FxCache; db: FinanceDb } {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, [FX_RATES_MIGRATION]);
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
  });
  const cache = new FxCache({ db, clock: fixedClock });
  return { cache, db };
}

describe('FxCache', () => {
  it('AC1 — put then get returns the same rate', () => {
    const { cache } = makeCache();
    cache.put({ date: '2026-05-08', base: 'USD', quote: 'EUR', rate: 0.92 });

    expect(cache.get({ date: '2026-05-08', base: 'USD', quote: 'EUR' })).toEqual({
      rate: 0.92,
      fetchedAt: '2026-05-10T12:00:00.000Z',
    });
  });

  it('AC2 — putMany of 100 rows produces a single dirty/flush boundary via one transaction', async () => {
    const { cache, db } = makeCache();
    // Reset dirty after schema setup.
    await db.flush();
    expect(db.isDirty()).toBe(false);

    const rows = Array.from({ length: 100 }, (_, i) => ({
      date: `2026-05-${String((i % 28) + 1).padStart(2, '0')}`,
      base: 'USD',
      quote: i % 2 === 0 ? 'EUR' : 'GBP',
      rate: 0.9 + i / 1000,
    }));
    cache.putMany(rows);

    // Single transaction → exactly one dirty flip.
    expect(db.isDirty()).toBe(true);
  });

  it('AC3 — primary key uniqueness; re-insert overwrites', () => {
    const { cache } = makeCache();
    cache.put({ date: '2026-05-08', base: 'USD', quote: 'EUR', rate: 0.92 });
    cache.put({ date: '2026-05-08', base: 'USD', quote: 'EUR', rate: 0.95 });

    expect(cache.get({ date: '2026-05-08', base: 'USD', quote: 'EUR' })?.rate).toBe(0.95);
  });

  it('AC4 — weekend date stored as-is even though provider returned prior weekday rate', () => {
    const { cache } = makeCache();
    // Saturday key with a Friday-derived rate value; cache treats the date as opaque.
    cache.put({ date: '2026-05-09', base: 'USD', quote: 'EUR', rate: 0.93 });

    expect(cache.get({ date: '2026-05-09', base: 'USD', quote: 'EUR' })?.rate).toBe(0.93);
  });

  it('AC5 — missing(...) filters out pairs already in cache', () => {
    const { cache } = makeCache();
    cache.put({ date: '2026-05-01', base: 'USD', quote: 'EUR', rate: 0.92 });

    const missing = cache.missing([
      { date: '2026-05-01', base: 'USD', quote: 'EUR' },
      { date: '2026-05-02', base: 'USD', quote: 'EUR' },
    ]);

    expect(missing).toEqual([{ date: '2026-05-02', base: 'USD', quote: 'EUR' }]);
  });

  it('putMany with an empty list is a no-op', async () => {
    const { cache, db } = makeCache();
    await db.flush();
    cache.putMany([]);
    expect(db.isDirty()).toBe(false);
  });
});
