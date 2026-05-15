import { memo } from 'react';
import { formatAmount, formatDate } from '@/format';
import type { CandidatePair } from '@/transfers/suggestions';
import { ConfidenceBadge } from '@/ui/widgets/ConfidenceBadge';

export interface SuggestedTransferRowProps {
  readonly pair: CandidatePair;
  readonly mainCurrency: string;
  readonly onLink: (pair: CandidatePair) => void;
  readonly onSkip: (pair: CandidatePair) => void;
  readonly onPickOther: (pair: CandidatePair) => void;
  readonly disabled?: boolean;
}

function deltaLabel(days: number): string {
  if (days === 0) return 'Δ 0 days';
  if (days === 1) return 'Δ 1 day';
  return `Δ ${days} days`;
}

function SuggestedTransferRowImpl({
  pair,
  mainCurrency,
  onLink,
  onSkip,
  onPickOther,
  disabled,
}: SuggestedTransferRowProps) {
  return (
    <article
      className="jim-suggested-transfer-row"
      data-confidence={pair.confidence}
      aria-label={`Suggested transfer: ${pair.outflowAccountName} → ${pair.inflowAccountName}`}
    >
      <header className="jim-suggested-row-header">
        <ConfidenceBadge confidence={pair.confidence} />
        <span className="jim-suggested-delta">{deltaLabel(pair.deltaDays)}</span>
      </header>

      <div className="jim-suggested-half jim-suggested-outflow">
        <span className="jim-suggested-date">{formatDate(pair.outflow.date, 'short')}</span>
        <span className="jim-suggested-account">{pair.outflowAccountName}</span>
        <span className="jim-suggested-description">{pair.outflow.description || '—'}</span>
        <span className="jim-suggested-amount jim-cell-num">
          {formatAmount(pair.outflow.original_amount, pair.outflow.original_currency)}
          {pair.outflow.original_currency !== mainCurrency && (
            <em className="jim-suggested-main">
              {' '}
              ({formatAmount(pair.outflowAmountMain, mainCurrency)} in main)
            </em>
          )}
        </span>
      </div>

      <div className="jim-suggested-half jim-suggested-inflow">
        <span className="jim-suggested-date">{formatDate(pair.inflow.date, 'short')}</span>
        <span className="jim-suggested-account">{pair.inflowAccountName}</span>
        <span className="jim-suggested-description">{pair.inflow.description || '—'}</span>
        <span className="jim-suggested-amount jim-cell-num">
          {formatAmount(pair.inflow.original_amount, pair.inflow.original_currency)}
          {pair.inflow.original_currency !== mainCurrency && (
            <em className="jim-suggested-main">
              {' '}
              ({formatAmount(pair.inflowAmountMain, mainCurrency)} in main)
            </em>
          )}
        </span>
      </div>

      <footer className="jim-suggested-row-actions">
        <button
          type="button"
          className="jim-settings-button"
          onClick={() => onLink(pair)}
          disabled={disabled}
          aria-label="Link this pair as a transfer"
        >
          Link
        </button>
        <button
          type="button"
          className="jim-settings-button jim-secondary"
          onClick={() => onSkip(pair)}
          disabled={disabled}
          aria-label="Skip this suggestion for the session"
        >
          Skip
        </button>
        <button
          type="button"
          className="jim-settings-button jim-tertiary"
          onClick={() => onPickOther(pair)}
          disabled={disabled}
          aria-label="Pick another counterparty"
        >
          Pick other
        </button>
      </footer>
    </article>
  );
}

export const SuggestedTransferRow = memo(SuggestedTransferRowImpl);
