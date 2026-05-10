import type { FinanceDb } from '@/db/financeDb';
import type { CachedRate, CachedRateLookup, RateKey } from '@/fx/cacheTypes';

export interface FxCacheOptions {
  readonly db: FinanceDb;
  readonly clock?: () => Date;
}

export class FxCache {
  private readonly db: FinanceDb;
  private readonly clock: () => Date;

  constructor(options: FxCacheOptions) {
    this.db = options.db;
    this.clock = options.clock ?? (() => new Date());
  }

  get(key: RateKey): CachedRateLookup | null {
    const row = this.db.get<{ rate: number; fetched_at: string }>(
      'SELECT rate, fetched_at FROM fx_rates WHERE date = ? AND base = ? AND quote = ?',
      [key.date, key.base, key.quote],
    );
    if (!row) return null;
    return { rate: row.rate, fetchedAt: row.fetched_at };
  }

  put(entry: Omit<CachedRate, 'fetched_at'> & { fetched_at?: string }): void {
    const fetchedAt = entry.fetched_at ?? this.clock().toISOString();
    this.db.run(
      `INSERT INTO fx_rates (date, base, quote, rate, fetched_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (date, base, quote) DO UPDATE SET rate = excluded.rate, fetched_at = excluded.fetched_at`,
      [entry.date, entry.base, entry.quote, entry.rate, fetchedAt],
    );
  }

  putMany(entries: readonly (Omit<CachedRate, 'fetched_at'> & { fetched_at?: string })[]): void {
    if (entries.length === 0) return;
    this.db.transaction(() => {
      for (const e of entries) {
        const fetchedAt = e.fetched_at ?? this.clock().toISOString();
        this.db.run(
          `INSERT INTO fx_rates (date, base, quote, rate, fetched_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (date, base, quote) DO UPDATE SET rate = excluded.rate, fetched_at = excluded.fetched_at`,
          [e.date, e.base, e.quote, e.rate, fetchedAt],
        );
      }
    });
  }

  missing(requests: readonly RateKey[]): RateKey[] {
    return requests.filter((req) => this.get(req) === null);
  }
}
