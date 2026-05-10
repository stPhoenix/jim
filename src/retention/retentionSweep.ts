import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { Logger } from '@/logging/logger';
import type { FinanceDb } from '@/db/financeDb';
import type { TransactionsAdapter } from '@/transactions/transactionsAdapter';

export interface RetentionSweepOptions {
  readonly db: FinanceDb;
  readonly transactions: TransactionsAdapter;
  readonly retentionDays: number;
  readonly now?: Date;
  readonly logger: Logger;
}

export interface SweepResult {
  readonly removed: number;
}

export function runRetentionSweep(options: RetentionSweepOptions): SweepResult {
  const now = options.now ?? new Date();
  const candidates = options.transactions.list({ includeDeleted: true });
  const targets = candidates.filter((t) => {
    if (t.deleted_at === null) return false;
    const age = differenceInCalendarDays(now, parseISO(t.deleted_at));
    return age > options.retentionDays;
  });
  if (targets.length === 0) {
    options.logger.debug('retention.sweep.empty', {});
    return { removed: 0 };
  }
  options.db.transaction(() => {
    for (const t of targets) {
      options.transactions.hardDelete(t.id);
    }
  });
  options.logger.info('retention.sweep', { removed: targets.length });
  return { removed: targets.length };
}
