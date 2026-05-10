import { Suspense } from 'react';

export function FinanceViewShell() {
  return (
    <Suspense fallback={<FinanceViewLoading />}>
      <FinanceViewEmpty />
    </Suspense>
  );
}

function FinanceViewLoading() {
  return (
    <div className="jim-finance-loading" role="status" aria-busy="true">
      <span className="jim-skeleton jim-skeleton--w-180 jim-skeleton--h-14" />
      <span className="jim-skeleton jim-skeleton--w-240 jim-skeleton--h-14" />
      <span className="jim-skeleton jim-skeleton--w-120 jim-skeleton--h-14" />
    </div>
  );
}

function FinanceViewEmpty() {
  return (
    <div className="jim-finance-empty">
      <p>Finance dashboard coming soon.</p>
    </div>
  );
}
