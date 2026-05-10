import { EmptyState } from '@/ui/dashboard/EmptyState';

export interface FinanceViewShellProps {
  readonly state?: 'loading' | 'error';
  readonly errorMessage?: string;
  readonly onRetry?: () => void;
}

export function FinanceViewShell({ state, errorMessage, onRetry }: FinanceViewShellProps) {
  if (state === 'error') {
    return (
      <EmptyState
        title="Failed to load database"
        hint={errorMessage ?? 'The finance database could not be opened.'}
        cta={
          onRetry !== undefined
            ? { label: 'Retry', onClick: onRetry, variant: 'primary' }
            : undefined
        }
      />
    );
  }

  return (
    <div className="jim-finance-loading" role="status" aria-busy="true">
      <span className="jim-skeleton jim-skeleton--w-180 jim-skeleton--h-14" />
      <span className="jim-skeleton jim-skeleton--w-240 jim-skeleton--h-14" />
      <span className="jim-skeleton jim-skeleton--w-120 jim-skeleton--h-14" />
    </div>
  );
}
