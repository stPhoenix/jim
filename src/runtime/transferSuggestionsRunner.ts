import type { Logger } from '@/logging/logger';
import type { FinanceDb } from '@/db/financeDb';
import { AccountsAdapter } from '@/accounts/accountsAdapter';
import { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import { FxCache } from '@/fx/fxCache';
import { buildSuggestionTxns } from '@/transfers/buildSuggestionTxns';
import { suggestTransferPairs } from '@/transfers/suggestions';
import { useSuggestionSettingsStore } from '@/state/suggestionSettingsStore';
import { useTransferSuggestionsStore } from '@/state/transferSuggestionsStore';
import { debounce, type DebouncedFn } from '@/util/debounce';

export const SUGGESTION_RECOMPUTE_DEBOUNCE_MS = 150;

export interface TransferSuggestionsRunnerDeps {
  readonly dbProvider: () => Promise<FinanceDb>;
  readonly mainCurrency: () => string;
  readonly logger: Logger;
  readonly debounceMs?: number;
}

export interface TransferSuggestionsRunnerHandle {
  trigger(): void;
  flush(): void;
  cancel(): void;
  runOnce(): Promise<void>;
}

export function buildTransferSuggestionsRunner(
  deps: TransferSuggestionsRunnerDeps,
): TransferSuggestionsRunnerHandle {
  const debounceMs = deps.debounceMs ?? SUGGESTION_RECOMPUTE_DEBOUNCE_MS;

  const runOnce = async (): Promise<void> => {
    const windowDays = useSuggestionSettingsStore.getState().transferSuggestionWindowDays;
    const t0 = performance.now();
    if (windowDays <= 0) {
      useTransferSuggestionsStore.getState().setCandidates([], 0);
      deps.logger.debug('suggestions.recompute', { windowDays, count: 0 });
      return;
    }
    try {
      const db = await deps.dbProvider();
      const accounts = new AccountsAdapter({ db }).list({ includeArchived: true });
      const txns = new TransactionsAdapter({ db }).list({ includeDeleted: false });
      const fxCache = new FxCache({ db });
      const enriched = buildSuggestionTxns({
        txns,
        accounts,
        fxCache,
        mainCurrency: deps.mainCurrency(),
      });
      const candidates = suggestTransferPairs({ txns: enriched, windowDays });
      const elapsed = performance.now() - t0;
      useTransferSuggestionsStore.getState().setCandidates(candidates, elapsed);
      deps.logger.debug('suggestions.recompute', {
        windowDays,
        eligibleTxns: enriched.length,
        candidates: candidates.length,
        elapsedMs: Math.round(elapsed),
      });
    } catch (error) {
      deps.logger.error('suggestions.recompute.failed', { error: String(error) });
    }
  };

  let inflight: Promise<void> | null = null;
  const fire = (): void => {
    if (inflight) return;
    inflight = runOnce().finally(() => {
      inflight = null;
    });
  };

  const debounced: DebouncedFn<[]> = debounce(fire, debounceMs);

  return {
    trigger: () => debounced(),
    flush: () => debounced.flush(),
    cancel: () => debounced.cancel(),
    runOnce: () => {
      debounced.cancel();
      return runOnce();
    },
  };
}
