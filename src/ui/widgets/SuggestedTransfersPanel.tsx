import { useMemo } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import {
  selectVisibleCandidates,
  useTransferSuggestionsStore,
} from '@/state/transferSuggestionsStore';
import { useSuggestionSettingsStore } from '@/state/suggestionSettingsStore';
import { useUiPrefsStore } from '@/state/uiPrefsStore';
import { SuggestedTransferRow } from '@/ui/widgets/SuggestedTransferRow';
import { SuggestedTransfersAlternates } from '@/ui/widgets/SuggestedTransfersAlternates';

export const SUGGESTED_TRANSFERS_EMPTY_HINT =
  'No transfer suggestions. Increase the suggestion window in settings if you expect more.';

const CONFIDENCE_RANK: Record<ConfidenceBucket, number> = { High: 0, Medium: 1, Low: 2 };

export interface SuggestedTransfersPanelProps {
  readonly mainCurrency: string;
  readonly onLink: (pair: CandidatePair) => void;
  readonly candidates?: readonly CandidatePair[];
  readonly windowDays?: number;
}

export function SuggestedTransfersPanel(props: SuggestedTransfersPanelProps) {
  const storeWindowDays = useSuggestionSettingsStore((s) => s.transferSuggestionWindowDays);
  const windowDays = props.windowDays ?? storeWindowDays;
  const visible = useTransferSuggestionsStore(useShallow(selectVisibleCandidates));
  const candidates = props.candidates ?? visible;
  const collapsed = useUiPrefsStore((s) => s.transferSuggestionsCollapsed);
  const toggle = useUiPrefsStore((s) => s.toggleTransferSuggestionsCollapsed);
  const addSkip = useTransferSuggestionsStore((s) => s.addSkip);
  const focusedPairKey = useTransferSuggestionsStore((s) => s.focusedPairKey);
  const toggleFocusedPair = useTransferSuggestionsStore((s) => s.toggleFocusedPair);

  const sorted = useMemo(() => [...candidates].sort(orderCandidates), [candidates]);

  if (windowDays <= 0) return null;

  const count = sorted.length;
  const Chevron = collapsed ? ChevronRight : ChevronDown;

  return (
    <section
      className="jim-suggested-transfers-panel"
      aria-label="Suggested transfers"
      data-collapsed={collapsed ? 'true' : 'false'}
    >
      <header className="jim-panel-section-title">
        <button
          type="button"
          className="jim-suggested-header-toggle"
          onClick={() => toggle()}
          aria-expanded={!collapsed}
          aria-controls="jim-suggested-transfers-body"
        >
          <Chevron size={14} aria-hidden />
          <h4>Suggested transfers ({count})</h4>
        </button>
      </header>

      {!collapsed && (
        <div id="jim-suggested-transfers-body" className="jim-suggested-body">
          {count === 0 ? (
            <p className="jim-empty-hint">{SUGGESTED_TRANSFERS_EMPTY_HINT}</p>
          ) : (
            <ul className="jim-suggested-list" role="list">
              {sorted.map((pair) => (
                <li key={pair.pairKey}>
                  <SuggestedTransferRow
                    pair={pair}
                    mainCurrency={props.mainCurrency}
                    onLink={props.onLink}
                    onSkip={(p) => addSkip(p.pairKey)}
                    onPickOther={(p) => toggleFocusedPair(p.pairKey)}
                  />
                  {focusedPairKey === pair.pairKey && (
                    <SuggestedTransfersAlternates
                      focused={pair}
                      mainCurrency={props.mainCurrency}
                      onLink={props.onLink}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export function orderCandidates(a: CandidatePair, b: CandidatePair): number {
  const byConf = CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence];
  if (byConf !== 0) return byConf;
  const aDate = earlierDate(a);
  const bDate = earlierDate(b);
  if (aDate !== bDate) return aDate < bDate ? -1 : 1;
  return Math.abs(a.outflowAmountMain) - Math.abs(b.outflowAmountMain);
}

function earlierDate(p: CandidatePair): string {
  return p.outflow.date < p.inflow.date ? p.outflow.date : p.inflow.date;
}
