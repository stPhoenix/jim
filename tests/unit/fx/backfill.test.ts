import { beforeAll, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations } from '@/db/migrations';
import {
  FX_RATES_MIGRATION,
  FxCache,
  backfillFxRates,
  retrySingleRate,
  type FxProvider,
  type RangeRates,
} from '@/fx';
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

function makeStack(): { cache: FxCache; provider: FxProvider; logger: Logger; db: FinanceDb } {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, [FX_RATES_MIGRATION]);
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
  });
  const cache = new FxCache({ db, clock: fixedClock });
  const provider: FxProvider = { fetchRate: vi.fn(), fetchRangeRates: vi.fn() };
  const logger = new Logger({ sink: new MemorySink(), clock: fixedClock });
  return { cache, provider, logger, db };
}

const buildRange = (base: string, quote: string, rates: Record<string, number>): RangeRates => {
  const dateMap = new Map<string, Map<string, number>>();
  for (const [date, rate] of Object.entries(rates)) {
    dateMap.set(date, new Map([[quote, rate]]));
  }
  const dates = Object.keys(rates).sort();
  return {
    base,
    start: dates[0]!,
    end: dates[dates.length - 1]!,
    rates: dateMap,
    fetchedAt: '2026-05-10T12:00:00.000Z',
  };
};

describe('backfillFxRates', () => {
  it('AC1 — 50 distinct (date, USD) pairs needing EUR → exactly one fetchRangeRates call', async () => {
    const stack = makeStack();
    const dates = Array.from(
      { length: 50 },
      (_, i) =>
        `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    );
    const pairs = dates.map((date) => ({ date, currency: 'USD' }));
    const responseRates: Record<string, number> = {};
    for (const d of dates) responseRates[d] = 0.92;
    (stack.provider.fetchRangeRates as ReturnType<typeof vi.fn>).mockResolvedValue(
      buildRange('USD', 'EUR', responseRates),
    );

    const result = await backfillFxRates(pairs, {
      provider: stack.provider,
      cache: stack.cache,
      mainCurrency: 'EUR',
      logger: stack.logger,
    });

    expect(stack.provider.fetchRangeRates).toHaveBeenCalledTimes(1);
    expect(result.fetched).toBe(new Set(dates).size);
    expect(result.failed).toEqual([]);
  });

  it('AC2 — successful rates persisted in a single transaction', async () => {
    const stack = makeStack();
    await stack.db.flush();
    expect(stack.db.isDirty()).toBe(false);

    (stack.provider.fetchRangeRates as ReturnType<typeof vi.fn>).mockResolvedValue(
      buildRange('USD', 'EUR', { '2026-04-01': 0.92, '2026-04-02': 0.93 }),
    );

    await backfillFxRates(
      [
        { date: '2026-04-01', currency: 'USD' },
        { date: '2026-04-02', currency: 'USD' },
      ],
      { provider: stack.provider, cache: stack.cache, mainCurrency: 'EUR', logger: stack.logger },
    );

    expect(stack.db.isDirty()).toBe(true); // single dirty flip post-transaction
    expect(stack.cache.get({ date: '2026-04-01', base: 'USD', quote: 'EUR' })?.rate).toBe(0.92);
  });

  it('AC3 — pairs the provider does not return appear in failed', async () => {
    const stack = makeStack();
    (stack.provider.fetchRangeRates as ReturnType<typeof vi.fn>).mockResolvedValue(
      buildRange('USD', 'EUR', { '2026-04-01': 0.92 }),
    );

    const result = await backfillFxRates(
      [
        { date: '2026-04-01', currency: 'USD' },
        { date: '2026-04-02', currency: 'USD' },
      ],
      { provider: stack.provider, cache: stack.cache, mainCurrency: 'EUR', logger: stack.logger },
    );

    expect(result.failed).toEqual([{ date: '2026-04-02', currency: 'USD' }]);
    expect(stack.cache.get({ date: '2026-04-02', base: 'USD', quote: 'EUR' })).toBeNull();
  });

  it('AC4 — pre-aborted signal short-circuits and reports failures', async () => {
    const stack = makeStack();
    const controller = new AbortController();
    controller.abort();

    const result = await backfillFxRates([{ date: '2026-04-01', currency: 'USD' }], {
      provider: stack.provider,
      cache: stack.cache,
      mainCurrency: 'EUR',
      logger: stack.logger,
      signal: controller.signal,
    });

    expect(stack.provider.fetchRangeRates).not.toHaveBeenCalled();
    expect(result.failed).toEqual([{ date: '2026-04-01', currency: 'USD' }]);
  });

  it('skips pairs already in cache', async () => {
    const stack = makeStack();
    stack.cache.put({ date: '2026-04-01', base: 'USD', quote: 'EUR', rate: 0.92 });

    const result = await backfillFxRates([{ date: '2026-04-01', currency: 'USD' }], {
      provider: stack.provider,
      cache: stack.cache,
      mainCurrency: 'EUR',
      logger: stack.logger,
    });

    expect(stack.provider.fetchRangeRates).not.toHaveBeenCalled();
    expect(result.fetched).toBe(0);
    expect(result.failed).toEqual([]);
  });

  it('skips identity (currency === mainCurrency) pairs', async () => {
    const stack = makeStack();

    const result = await backfillFxRates([{ date: '2026-04-01', currency: 'EUR' }], {
      provider: stack.provider,
      cache: stack.cache,
      mainCurrency: 'EUR',
      logger: stack.logger,
    });

    expect(stack.provider.fetchRangeRates).not.toHaveBeenCalled();
    expect(result.skipped).toBe(1);
  });
});

describe('retrySingleRate', () => {
  it('AC5 — single-row retry hits provider, caches rate, returns ok', async () => {
    const stack = makeStack();
    (stack.provider.fetchRate as ReturnType<typeof vi.fn>).mockResolvedValue({
      rate: 0.92,
      fetchedAt: '2026-05-10T12:00:00.000Z',
      date: '2026-04-01',
      base: 'USD',
      quote: 'EUR',
    });

    const result = await retrySingleRate({
      provider: stack.provider,
      cache: stack.cache,
      base: 'USD',
      quote: 'EUR',
      date: '2026-04-01',
      logger: stack.logger,
    });

    expect(result).toEqual({ ok: true, rate: 0.92 });
    expect(stack.cache.get({ date: '2026-04-01', base: 'USD', quote: 'EUR' })?.rate).toBe(0.92);
  });

  it('returns ok identity for same-currency retry without provider call', async () => {
    const stack = makeStack();
    const result = await retrySingleRate({
      provider: stack.provider,
      cache: stack.cache,
      base: 'EUR',
      quote: 'EUR',
      date: '2026-04-01',
      logger: stack.logger,
    });
    expect(result).toEqual({ ok: true, rate: 1 });
    expect(stack.provider.fetchRate).not.toHaveBeenCalled();
  });
});
