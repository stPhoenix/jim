import type { ReactNode } from 'react';
import { FilterBar } from '@/ui/dashboard/FilterBar';
import { EmptyState } from '@/ui/dashboard/EmptyState';

export interface DashboardSlots {
  readonly balanceWidget?: ReactNode;
  readonly cashflowWidget?: ReactNode;
  readonly pies?: ReactNode;
  readonly table?: ReactNode;
  readonly transfersSection?: ReactNode;
}

export interface DashboardShellProps {
  readonly availableAccounts: ReadonlyArray<{ id: string; name: string }>;
  readonly availableCategories: readonly string[];
  readonly availableCurrencies: readonly string[];
  readonly mainCurrency: string;
  readonly visibleTxnCount: number;
  readonly onImportCsv?: () => void;
  readonly slots?: DashboardSlots;
}

export function DashboardShell(props: DashboardShellProps) {
  const empty = props.visibleTxnCount === 0;
  const slots = props.slots ?? {};

  return (
    <div className="jim-dashboard">
      <FilterBar
        availableAccounts={props.availableAccounts}
        availableCategories={props.availableCategories}
        availableCurrencies={props.availableCurrencies}
        mainCurrency={props.mainCurrency}
        onImportCsv={props.onImportCsv}
      />

      {empty ? (
        <EmptyState
          title="No transactions match the current filters"
          hint="Adjust the date range or clear filters to see your data."
        />
      ) : (
        <>
          <section className="jim-widgets-row">
            <div className="jim-widget-slot">
              {slots.balanceWidget ?? <EmptyState title="Balance widget mounts here (F20)" />}
            </div>
            <div className="jim-widget-slot">
              {slots.cashflowWidget ?? <EmptyState title="Cashflow widget mounts here (F22)" />}
            </div>
          </section>
          <section className="jim-charts-row">
            {slots.pies ?? <EmptyState title="Pie charts mount here (F21)" />}
          </section>
          <section className="jim-table-section">
            {slots.table ?? <EmptyState title="Transactions table mounts here (F23)" />}
          </section>
          <section className="jim-transfers-section">
            {slots.transfersSection ?? <EmptyState title="Transfers section mounts here (F25)" />}
          </section>
        </>
      )}
    </div>
  );
}
