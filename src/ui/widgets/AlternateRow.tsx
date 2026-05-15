import { memo } from 'react';
import { CornerDownRight } from 'lucide-react';
import { formatAmount, formatDate } from '@/format';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import { ConfidenceBadge } from '@/ui/widgets/ConfidenceBadge';

function deltaLabel(days: number): string {
  if (days === 0) return 'Δ 0 days';
  if (days === 1) return 'Δ 1 day';
  return `Δ ${days} days`;
}

export interface AlternateRowProps {
  readonly alternate: CandidatePair;
  readonly focusedTxnIds: ReadonlySet<string>;
  readonly mainCurrency: string;
  readonly onLink: (pair: CandidatePair) => void;
  readonly disabled?: boolean;
}

function AlternateRowImpl({
  alternate,
  focusedTxnIds,
  mainCurrency,
  onLink,
  disabled,
}: AlternateRowProps) {
  const other = pickOtherHalf(alternate, focusedTxnIds);
  return (
    <article
      className="jim-suggested-alternate-row"
      data-confidence={alternate.confidence as ConfidenceBucket}
    >
      <header className="jim-suggested-row-header">
        <ConfidenceBadge confidence={alternate.confidence} />
        <span className="jim-suggested-delta">{deltaLabel(alternate.deltaDays)}</span>
      </header>
      <div className="jim-suggested-alternate-body">
        <CornerDownRight size={12} className="jim-suggested-alternate-arrow" aria-hidden />
        <span className="jim-suggested-date">{formatDate(other.date, 'short')}</span>
        <span className="jim-suggested-account">{other.accountName}</span>
        <span className="jim-suggested-description">{other.description || '—'}</span>
        <span className="jim-suggested-amount jim-cell-num">
          {formatAmount(other.originalAmount, other.originalCurrency)}
          {other.originalCurrency !== mainCurrency && (
            <em className="jim-suggested-main">
              {' '}
              ({formatAmount(other.amountInMain, mainCurrency)} in main)
            </em>
          )}
        </span>
      </div>
      <footer className="jim-suggested-row-actions">
        <button
          type="button"
          className="jim-settings-button"
          onClick={() => onLink(alternate)}
          disabled={disabled}
          aria-label="Link this alternate pair as a transfer"
        >
          Link this
        </button>
      </footer>
    </article>
  );
}

interface OtherHalf {
  readonly date: string;
  readonly accountName: string;
  readonly description: string;
  readonly originalAmount: number;
  readonly originalCurrency: string;
  readonly amountInMain: number;
}

function pickOtherHalf(pair: CandidatePair, focused: ReadonlySet<string>): OtherHalf {
  const outflowShared = focused.has(pair.outflow.id);
  if (outflowShared) {
    return {
      date: pair.inflow.date,
      accountName: pair.inflowAccountName,
      description: pair.inflow.description,
      originalAmount: pair.inflow.original_amount,
      originalCurrency: pair.inflow.original_currency,
      amountInMain: pair.inflowAmountMain,
    };
  }
  return {
    date: pair.outflow.date,
    accountName: pair.outflowAccountName,
    description: pair.outflow.description,
    originalAmount: pair.outflow.original_amount,
    originalCurrency: pair.outflow.original_currency,
    amountInMain: pair.outflowAmountMain,
  };
}

export const AlternateRow = memo(AlternateRowImpl);
