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
      Loading…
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
