import type { ReactNode } from 'react';

export interface EmptyStateCta {
  readonly label: string;
  readonly onClick: () => void;
  readonly variant?: 'primary' | 'secondary';
}

export interface EmptyStateProps {
  readonly title: string;
  readonly hint?: string;
  readonly icon?: ReactNode;
  readonly cta?: EmptyStateCta;
}

export function EmptyState({ title, hint, icon, cta }: EmptyStateProps) {
  return (
    <div className="jim-empty-state" role="status">
      {icon !== undefined && (
        <span className="jim-empty-icon" aria-hidden>
          {icon}
        </span>
      )}
      <p className="jim-empty-title">{title}</p>
      {hint !== undefined && <p className="jim-empty-hint">{hint}</p>}
      {cta !== undefined && (
        <button
          type="button"
          className={`jim-empty-cta ${cta.variant === 'secondary' ? 'jim-secondary' : 'jim-primary'}`}
          onClick={cta.onClick}
        >
          {cta.label}
        </button>
      )}
    </div>
  );
}
