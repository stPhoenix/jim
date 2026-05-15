import type { CSSProperties } from 'react';
import type { ConfidenceBucket } from '@/transfers/suggestions';

const COLOR_VAR: Record<ConfidenceBucket, string> = {
  High: 'var(--color-green)',
  Medium: 'var(--color-yellow)',
  Low: 'var(--text-muted)',
};

const LABEL: Record<ConfidenceBucket, string> = {
  High: 'HIGH',
  Medium: 'MED',
  Low: 'LOW',
};

export interface ConfidenceBadgeProps {
  readonly confidence: ConfidenceBucket;
}

export function ConfidenceBadge({ confidence }: ConfidenceBadgeProps) {
  const style: CSSProperties = {
    '--jim-confidence-color': COLOR_VAR[confidence],
  } as CSSProperties;
  return (
    <span
      className={`jim-confidence-badge jim-confidence-${confidence.toLowerCase()}`}
      style={style}
      aria-label={`Confidence: ${confidence}`}
    >
      {LABEL[confidence]}
    </span>
  );
}
