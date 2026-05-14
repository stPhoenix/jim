import type { Logger } from '@/logging/logger';
import type { FxCache } from '@/fx/fxCache';
import type { FxProvider } from '@/fx/types';

export interface MissingRatePair {
  readonly date: string;
  readonly currency: string;
}

export interface BackfillReport {
  readonly fetched: number;
  readonly failed: readonly MissingRatePair[];
  readonly skipped: number;
}

export interface BackfillFxOptions {
  readonly provider: FxProvider;
  readonly cache: FxCache;
  readonly mainCurrency: string;
  readonly logger: Logger;
  readonly signal?: AbortSignal;
}

export async function backfillFxRates(
  pairs: readonly MissingRatePair[],
  options: BackfillFxOptions,
): Promise<BackfillReport> {
  const { provider, cache, mainCurrency, logger, signal } = options;

  const eligible = pairs.filter((p) => p.currency !== mainCurrency);
  const skipped = pairs.length - eligible.length;
  const missing = cache.missing(
    eligible.map((p) => ({ date: p.date, base: p.currency, quote: mainCurrency })),
  );
  if (missing.length === 0) {
    return { fetched: 0, failed: [], skipped };
  }

  const byCurrency = groupByCurrency(missing);

  let fetched = 0;
  const failed: MissingRatePair[] = [];

  for (const [currency, group] of byCurrency) {
    if (signal?.aborted) {
      logger.warn('fx.backfill.aborted', { currency, remaining: group.length });
      for (const g of group) failed.push(g);
      continue;
    }
    const groupResult = await fetchGroup({
      currency,
      group,
      provider,
      cache,
      mainCurrency,
      logger,
      signal,
    });
    fetched += groupResult.fetched;
    for (const f of groupResult.failed) failed.push(f);
    if (groupResult.aborted) break;
  }

  return { fetched, failed, skipped };
}

function groupByCurrency(
  missing: ReadonlyArray<{ date: string; base: string }>,
): Map<string, MissingRatePair[]> {
  const byCurrency = new Map<string, MissingRatePair[]>();
  for (const m of missing) {
    const list = byCurrency.get(m.base) ?? [];
    list.push({ date: m.date, currency: m.base });
    byCurrency.set(m.base, list);
  }
  return byCurrency;
}

interface FetchGroupOptions {
  readonly currency: string;
  readonly group: readonly MissingRatePair[];
  readonly provider: FxProvider;
  readonly cache: FxCache;
  readonly mainCurrency: string;
  readonly logger: Logger;
  readonly signal: AbortSignal | undefined;
}

interface FetchGroupResult {
  readonly fetched: number;
  readonly failed: readonly MissingRatePair[];
  readonly aborted: boolean;
}

async function fetchGroup(opts: FetchGroupOptions): Promise<FetchGroupResult> {
  const { currency, group, provider, cache, mainCurrency, logger, signal } = opts;
  const dates = group.map((g) => g.date).sort((a, b) => a.localeCompare(b));
  const start = dates[0]!;
  const end = dates[dates.length - 1]!;
  try {
    const range = await provider.fetchRangeRates({
      base: currency,
      quotes: [mainCurrency],
      start,
      end,
      signal,
    });
    const { entries, returnedDates } = collectRangeEntries(range, currency, mainCurrency);
    cache.putMany(entries);
    const failed = group.filter((g) => !returnedDates.has(g.date));
    logger.info('fx.backfill.group', {
      currency,
      requested: group.length,
      fetched: entries.length,
      failed: group.length - entries.length,
    });
    return { fetched: entries.length, failed, aborted: false };
  } catch (error) {
    logger.warn('fx.backfill.failed', { currency, error: String(error) });
    const aborted = error instanceof Error && error.name === 'AbortError';
    return { fetched: 0, failed: [...group], aborted };
  }
}

interface RangeLike {
  readonly rates: ReadonlyMap<string, ReadonlyMap<string, number>>;
  readonly fetchedAt: string;
}

function collectRangeEntries(
  range: RangeLike,
  base: string,
  quote: string,
): {
  entries: Array<Parameters<FxCache['putMany']>[0][number]>;
  returnedDates: ReadonlySet<string>;
} {
  const entries: Array<Parameters<FxCache['putMany']>[0][number]> = [];
  const returnedDates = new Set<string>();
  for (const [date, perQuote] of range.rates) {
    const rate = perQuote.get(quote);
    if (rate === undefined) continue;
    entries.push({ date, base, quote, rate, fetched_at: range.fetchedAt });
    returnedDates.add(date);
  }
  return { entries, returnedDates };
}

export interface RetryRateOptions {
  readonly provider: FxProvider;
  readonly cache: FxCache;
  readonly base: string;
  readonly quote: string;
  readonly date: string;
  readonly logger: Logger;
  readonly signal?: AbortSignal;
}

export type RetryRateResult =
  | { readonly ok: true; readonly rate: number }
  | { readonly ok: false; readonly reason: string };

export async function retrySingleRate(options: RetryRateOptions): Promise<RetryRateResult> {
  const { provider, cache, base, quote, date, logger, signal } = options;
  if (base === quote) return { ok: true, rate: 1 };
  try {
    const fetched = await provider.fetchRate({ base, quote, date, signal });
    cache.put({ date, base, quote, rate: fetched.rate, fetched_at: fetched.fetchedAt });
    logger.info('fx.retry.ok', { base, quote, date });
    return { ok: true, rate: fetched.rate };
  } catch (error) {
    logger.warn('fx.retry.failed', { base, quote, date, error: String(error) });
    return { ok: false, reason: String(error) };
  }
}
