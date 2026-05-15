import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CandidatePair } from '@/transfers/suggestions';
import { selectAlternates, useTransferSuggestionsStore } from '@/state/transferSuggestionsStore';
import { AlternateRow } from '@/ui/widgets/AlternateRow';

export const ALTERNATES_EMPTY_HINT = 'No other candidates for this transaction.';

export interface SuggestedTransfersAlternatesProps {
  readonly focused: CandidatePair;
  readonly mainCurrency: string;
  readonly onLink: (pair: CandidatePair) => void;
}

export function SuggestedTransfersAlternates(props: SuggestedTransfersAlternatesProps) {
  const alternates = useTransferSuggestionsStore(useShallow(selectAlternates));
  const focusedTxnIds = useMemo(
    () => new Set([props.focused.outflow.id, props.focused.inflow.id]),
    [props.focused.outflow.id, props.focused.inflow.id],
  );
  const ordered = useMemo(() => [...alternates].sort(byConfidenceThenDelta), [alternates]);

  return (
    <div className="jim-suggested-alternates" role="region" aria-label="Alternates">
      <header className="jim-suggested-alternates-title">
        Alternates for the {props.focused.outflow.original_amount < 0 ? 'outflow' : 'inflow'} on{' '}
        {props.focused.outflow.date}
      </header>
      {ordered.length === 0 ? (
        <p className="jim-empty-hint">{ALTERNATES_EMPTY_HINT}</p>
      ) : (
        <ul className="jim-suggested-alternates-list" role="list">
          {ordered.map((alt) => (
            <li key={alt.pairKey}>
              <AlternateRow
                alternate={alt}
                focusedTxnIds={focusedTxnIds}
                mainCurrency={props.mainCurrency}
                onLink={props.onLink}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const RANK = { High: 0, Medium: 1, Low: 2 } as const;

export function byConfidenceThenDelta(a: CandidatePair, b: CandidatePair): number {
  const byConf = RANK[a.confidence] - RANK[b.confidence];
  if (byConf !== 0) return byConf;
  return a.deltaDays - b.deltaDays;
}
