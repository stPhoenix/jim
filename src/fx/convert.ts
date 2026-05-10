import type { Logger } from '@/logging/logger';
import type { FxCache } from '@/fx/fxCache';
import type { FxProvider } from '@/fx/types';

export type RateResult =
  | {
      readonly kind: 'ok';
      readonly amount: number;
      readonly rate: number;
      readonly source: 'identity' | 'cache' | 'provider';
    }
  | { readonly kind: 'pending'; readonly reason: string };

export interface FxConverterOptions {
  readonly cache: FxCache;
  readonly provider: FxProvider;
  readonly logger: Logger;
}

export class FxConverter {
  private readonly cache: FxCache;
  private readonly provider: FxProvider;
  private readonly logger: Logger;

  constructor(options: FxConverterOptions) {
    this.cache = options.cache;
    this.provider = options.provider;
    this.logger = options.logger;
  }

  async convert(amount: number, from: string, to: string, date: string): Promise<RateResult> {
    if (from === to) {
      return { kind: 'ok', amount, rate: 1, source: 'identity' };
    }
    const cached = this.cache.get({ date, base: from, quote: to });
    if (cached) {
      return { kind: 'ok', amount: amount * cached.rate, rate: cached.rate, source: 'cache' };
    }
    try {
      const fetched = await this.provider.fetchRate({ base: from, quote: to, date });
      this.cache.put({
        date,
        base: from,
        quote: to,
        rate: fetched.rate,
        fetched_at: fetched.fetchedAt,
      });
      return { kind: 'ok', amount: amount * fetched.rate, rate: fetched.rate, source: 'provider' };
    } catch (error) {
      this.logger.warn('fx.convert.pending', {
        base: from,
        quote: to,
        date,
        error: String(error),
      });
      return { kind: 'pending', reason: String(error) };
    }
  }
}
