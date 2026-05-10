import type { Logger } from '@/logging/logger';
import { frankfurterRangeResponse, frankfurterSingleResponse } from '@/fx/frankfurterSchemas';
import {
  FxFetchError,
  type FetchRangeOptions,
  type FetchRateOptions,
  type FxProvider,
  type FxRate,
  type RangeRates,
} from '@/fx/types';

const DEFAULT_BASE_URL = 'https://api.frankfurter.dev/v1';
const DEFAULT_TIMEOUT_MS = 10_000;

export interface FrankfurterProviderOptions {
  readonly logger: Logger;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetch?: typeof fetch;
  readonly clock?: () => Date;
}

export class FrankfurterProvider implements FxProvider {
  private readonly logger: Logger;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly clock: () => Date;

  constructor(options: FrankfurterProviderOptions) {
    this.logger = options.logger;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetch ?? fetch.bind(globalThis);
    this.clock = options.clock ?? (() => new Date());
  }

  async fetchRate(options: FetchRateOptions): Promise<FxRate> {
    const url = `${this.baseUrl}/${encodeURIComponent(options.date)}?base=${encodeURIComponent(
      options.base,
    )}&symbols=${encodeURIComponent(options.quote)}`;
    const json = await this.request<unknown>(url, options.signal);
    const parsed = frankfurterSingleResponse.safeParse(json);
    if (!parsed.success) {
      throw new FxFetchError('parse', `bad Frankfurter response: ${parsed.error.message}`);
    }
    const rate = parsed.data.rates[options.quote];
    if (rate === undefined) {
      throw new FxFetchError('parse', `quote ${options.quote} missing in response`);
    }
    return {
      rate,
      fetchedAt: this.clock().toISOString(),
      date: options.date,
      base: options.base,
      quote: options.quote,
    };
  }

  async fetchRangeRates(options: FetchRangeOptions): Promise<RangeRates> {
    const url = `${this.baseUrl}/${encodeURIComponent(options.start)}..${encodeURIComponent(
      options.end,
    )}?base=${encodeURIComponent(options.base)}&symbols=${options.quotes
      .map(encodeURIComponent)
      .join(',')}`;
    const json = await this.request<unknown>(url, options.signal);
    const parsed = frankfurterRangeResponse.safeParse(json);
    if (!parsed.success) {
      throw new FxFetchError('parse', `bad Frankfurter range response: ${parsed.error.message}`);
    }
    const dateMap = new Map<string, Map<string, number>>();
    for (const [date, perQuote] of Object.entries(parsed.data.rates)) {
      const inner = new Map<string, number>();
      for (const [quote, rate] of Object.entries(perQuote)) {
        inner.set(quote, rate);
      }
      dateMap.set(date, inner);
    }
    return {
      base: parsed.data.base,
      start: parsed.data.start_date,
      end: parsed.data.end_date,
      rates: dateMap,
      fetchedAt: this.clock().toISOString(),
    };
  }

  private async request<T>(url: string, externalSignal?: AbortSignal): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('fx-timeout')), this.timeoutMs);
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort(externalSignal.reason);
      else externalSignal.addEventListener('abort', () => controller.abort(externalSignal.reason));
    }
    const start = Date.now();
    try {
      const response = await this.fetchImpl(url, { signal: controller.signal });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        this.logger.warn('fx.http.fail', {
          url,
          status: response.status,
          durationMs: Date.now() - start,
        });
        throw new FxFetchError(
          'http',
          `Frankfurter ${response.status}: ${text.slice(0, 200)}`,
          response.status,
        );
      }
      try {
        const json = (await response.json()) as T;
        this.logger.debug('fx.http.ok', { url, durationMs: Date.now() - start });
        return json;
      } catch (error) {
        throw new FxFetchError(
          'parse',
          'Frankfurter response was not valid JSON',
          undefined,
          error,
        );
      }
    } catch (error) {
      if (error instanceof FxFetchError) throw error;
      if (
        error instanceof Error &&
        (error.name === 'AbortError' || (error as { code?: string }).code === 'ABORT_ERR')
      ) {
        throw error;
      }
      throw new FxFetchError('network', `network error: ${String(error)}`, undefined, error);
    } finally {
      clearTimeout(timer);
    }
  }
}
