import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { FrankfurterProvider } from '@/fx/frankfurterProvider';
import { FxFetchError } from '@/fx/types';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

const BASE = 'https://api.frankfurter.dev/v1';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const logger = () =>
  new Logger({ sink: new MemorySink(), clock: () => new Date('2026-05-10T12:00:00.000Z') });

describe('FrankfurterProvider.fetchRate', () => {
  it('AC1 — returns { rate, fetchedAt } on success', async () => {
    server.use(
      http.get(`${BASE}/2026-05-08`, () =>
        HttpResponse.json({ amount: 1, base: 'USD', date: '2026-05-08', rates: { EUR: 0.93 } }),
      ),
    );

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    const result = await provider.fetchRate({ base: 'USD', quote: 'EUR', date: '2026-05-08' });

    expect(result.rate).toBe(0.93);
    expect(result.fetchedAt).toBe('2026-05-10T12:00:00.000Z');
    expect(result.date).toBe('2026-05-08');
  });

  it('AC2 — non-trading day returns the nearest-prior weekday rate (server resolves)', async () => {
    // Saturday 2026-05-09; Frankfurter returns Friday's rate but echoes the requested URL date.
    server.use(
      http.get(`${BASE}/2026-05-09`, () =>
        HttpResponse.json({ amount: 1, base: 'USD', date: '2026-05-08', rates: { EUR: 0.93 } }),
      ),
    );

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    const result = await provider.fetchRate({ base: 'USD', quote: 'EUR', date: '2026-05-09' });

    expect(result.rate).toBe(0.93);
    // Caller's date is preserved; F09 caches against the requested date.
    expect(result.date).toBe('2026-05-09');
  });

  it('AC3 — HTTP 5xx surfaces FxFetchError', async () => {
    server.use(http.get(`${BASE}/2026-05-08`, () => new HttpResponse('oops', { status: 503 })));

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    await expect(
      provider.fetchRate({ base: 'USD', quote: 'EUR', date: '2026-05-08' }),
    ).rejects.toBeInstanceOf(FxFetchError);
  });

  it('AC4 — abort mid-flight rejects with AbortError', async () => {
    server.use(
      http.get(`${BASE}/2026-05-08`, async () => {
        await new Promise((r) => setTimeout(r, 200));
        return HttpResponse.json({
          amount: 1,
          base: 'USD',
          date: '2026-05-08',
          rates: { EUR: 0.93 },
        });
      }),
    );

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    const controller = new AbortController();
    const promise = provider.fetchRate({
      base: 'USD',
      quote: 'EUR',
      date: '2026-05-08',
      signal: controller.signal,
    });
    controller.abort();

    await expect(promise).rejects.toMatchObject({ name: expect.stringMatching(/Abort/) });
  });

  it('AC5 — bad JSON body returns a typed parse error', async () => {
    server.use(http.get(`${BASE}/2026-05-08`, () => new HttpResponse('not-json', { status: 200 })));

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    await expect(
      provider.fetchRate({ base: 'USD', quote: 'EUR', date: '2026-05-08' }),
    ).rejects.toMatchObject({ name: 'FxFetchError', kind: 'parse' });
  });

  it('rejects with parse error if quote symbol is missing in response', async () => {
    server.use(
      http.get(`${BASE}/2026-05-08`, () =>
        HttpResponse.json({ amount: 1, base: 'USD', date: '2026-05-08', rates: { GBP: 0.8 } }),
      ),
    );

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    await expect(
      provider.fetchRate({ base: 'USD', quote: 'EUR', date: '2026-05-08' }),
    ).rejects.toMatchObject({ kind: 'parse' });
  });
});

describe('FrankfurterProvider.fetchRangeRates', () => {
  it('returns a date→quote→rate map', async () => {
    server.use(
      http.get(`${BASE}/2026-05-01..2026-05-03`, () =>
        HttpResponse.json({
          amount: 1,
          base: 'USD',
          start_date: '2026-05-01',
          end_date: '2026-05-03',
          rates: {
            '2026-05-01': { EUR: 0.92, GBP: 0.79 },
            '2026-05-02': { EUR: 0.93, GBP: 0.8 },
          },
        }),
      ),
    );

    const provider = new FrankfurterProvider({
      logger: logger(),
      clock: () => new Date('2026-05-10T12:00:00.000Z'),
    });
    const result = await provider.fetchRangeRates({
      base: 'USD',
      quotes: ['EUR', 'GBP'],
      start: '2026-05-01',
      end: '2026-05-03',
    });

    expect(result.rates.get('2026-05-01')?.get('EUR')).toBe(0.92);
    expect(result.rates.get('2026-05-02')?.get('GBP')).toBe(0.8);
  });
});
