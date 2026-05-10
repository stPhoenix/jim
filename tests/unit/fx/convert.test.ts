import { beforeAll, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations } from '@/db/migrations';
import { FX_RATES_MIGRATION, FxCache, FxConverter, type FxProvider } from '@/fx';
import { FxFetchError } from '@/fx/types';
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

function makeStack(): {
  converter: FxConverter;
  cache: FxCache;
  provider: FxProvider;
  sink: MemorySink;
} {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, [FX_RATES_MIGRATION]);
  const sink = new MemorySink();
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink, clock: fixedClock }),
  });
  const cache = new FxCache({ db, clock: fixedClock });
  const provider: FxProvider = {
    fetchRate: vi.fn(),
    fetchRangeRates: vi.fn(),
  };
  const converter = new FxConverter({
    cache,
    provider,
    logger: new Logger({ sink, clock: fixedClock }),
  });
  return { converter, cache, provider, sink };
}

describe('FxConverter.convert', () => {
  it('AC1 — same-currency short-circuits without touching cache or provider', async () => {
    const { converter, provider } = makeStack();
    const result = await converter.convert(100, 'USD', 'USD', '2026-05-08');

    expect(result).toEqual({ kind: 'ok', amount: 100, rate: 1, source: 'identity' });
    expect(provider.fetchRate).not.toHaveBeenCalled();
  });

  it('AC2 — cache hit converts without provider call', async () => {
    const { converter, cache, provider } = makeStack();
    cache.put({ date: '2026-05-08', base: 'USD', quote: 'EUR', rate: 0.92 });

    const result = await converter.convert(100, 'USD', 'EUR', '2026-05-08');

    expect(result).toMatchObject({ kind: 'ok', amount: 92, source: 'cache' });
    expect(provider.fetchRate).not.toHaveBeenCalled();
  });

  it('AC3 — cache miss → provider call → write-through; second call hits cache', async () => {
    const { converter, provider } = makeStack();
    (provider.fetchRate as ReturnType<typeof vi.fn>).mockResolvedValue({
      rate: 0.92,
      fetchedAt: '2026-05-10T12:00:00.000Z',
      date: '2026-05-08',
      base: 'USD',
      quote: 'EUR',
    });

    const first = await converter.convert(100, 'USD', 'EUR', '2026-05-08');
    expect(first).toMatchObject({ kind: 'ok', amount: 92, source: 'provider' });

    const second = await converter.convert(100, 'USD', 'EUR', '2026-05-08');
    expect(second).toMatchObject({ kind: 'ok', amount: 92, source: 'cache' });

    expect(provider.fetchRate).toHaveBeenCalledTimes(1);
  });

  it('AC4 — provider failure returns pending, error logged but never thrown', async () => {
    const { converter, provider, sink } = makeStack();
    (provider.fetchRate as ReturnType<typeof vi.fn>).mockRejectedValue(
      new FxFetchError('http', 'Frankfurter 503'),
    );

    const result = await converter.convert(100, 'USD', 'EUR', '2026-05-08');

    expect(result.kind).toBe('pending');
    expect(sink.lines.some((l) => l.includes('[warn] fx.convert.pending'))).toBe(true);
  });
});
