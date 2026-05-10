import type { FinanceDb } from '@/db/financeDb';
import type { CachedRate } from '@/fx/cacheTypes';

export interface ListCachedRatesFilters {
  readonly base?: string;
  readonly quote?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
}

export function listCachedRates(db: FinanceDb, filters: ListCachedRatesFilters = {}): CachedRate[] {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filters.base) {
    where.push('base = ?');
    params.push(filters.base);
  }
  if (filters.quote) {
    where.push('quote = ?');
    params.push(filters.quote);
  }
  if (filters.dateFrom) {
    where.push('date >= ?');
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    where.push('date <= ?');
    params.push(filters.dateTo);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return db.all<CachedRate>(
    `SELECT date, base, quote, rate, fetched_at FROM fx_rates ${clause} ORDER BY date DESC, base, quote`,
    params,
  );
}
