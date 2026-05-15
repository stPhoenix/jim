import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { FilterBar } from '@/ui/dashboard/FilterBar';
import { EmptyState } from '@/ui/dashboard/EmptyState';

export interface DashboardSlots {
  readonly balanceWidget?: ReactNode;
  readonly cashflowWidget?: ReactNode;
  readonly pies?: ReactNode;
  readonly table?: ReactNode;
  readonly transfersSection?: ReactNode;
  readonly categoriesPanel?: ReactNode;
}

export interface DashboardShellProps {
  readonly availableAccounts: ReadonlyArray<{ id: string; name: string }>;
  readonly availableCategories: readonly string[];
  readonly availableCurrencies: readonly string[];
  readonly mainCurrency: string;
  readonly visibleTxnCount: number;
  readonly onImportCsv?: () => void;
  readonly onDownloadSample?: () => void;
  readonly onChangeMainCurrency?: (currency: string) => void;
  readonly slots?: DashboardSlots;
  readonly loading?: boolean;
  readonly hasAnyData?: boolean;
}

export function DashboardShell(props: DashboardShellProps) {
  const empty = props.visibleTxnCount === 0;
  const slots = props.slots ?? {};
  const hasAnyData = props.hasAnyData ?? true;

  const filterBar = (
    <FilterBar
      availableAccounts={props.availableAccounts}
      availableCategories={props.availableCategories}
      availableCurrencies={props.availableCurrencies}
      mainCurrency={props.mainCurrency}
      onImportCsv={props.onImportCsv}
      onDownloadSample={props.onDownloadSample}
      onChangeMainCurrency={props.onChangeMainCurrency}
    />
  );

  return (
    <div className="jim-dashboard">
      {props.loading ? (
        <DashboardLoadingGrid balanceSlot={slots.balanceWidget} filterBar={filterBar} />
      ) : empty ? (
        <>
          {filterBar}
          {slots.categoriesPanel}
          <EmptyState
            icon={<Inbox size={28} aria-hidden />}
            title={hasAnyData ? 'No transactions match the current filters' : 'No transactions yet'}
            hint={
              hasAnyData
                ? 'Adjust the date range or clear filters to see your data.'
                : 'Import a CSV to get started — sample CSV available in settings.'
            }
            cta={
              !hasAnyData && props.onImportCsv
                ? { label: 'Import CSV', onClick: props.onImportCsv, variant: 'primary' }
                : undefined
            }
          />
        </>
      ) : (
        <>
          <section className="jim-widgets-row" aria-label="Overview">
            <div className="jim-widget-slot">
              {slots.balanceWidget ?? <WidgetSkeleton label="Balance" />}
            </div>
            <div className="jim-widget-slot">
              {slots.cashflowWidget ?? <WidgetSkeleton label="Cashflow" />}
            </div>
          </section>
          <section className="jim-charts-row" aria-label="Breakdown">
            {slots.pies ?? <WidgetSkeleton label="Pie charts" />}
          </section>
          {filterBar}
          {slots.categoriesPanel}
          <section className="jim-table-section" aria-label="Transactions">
            {slots.table ?? <WidgetSkeleton label="Transactions" tall />}
          </section>
          <section className="jim-transfers-section" aria-label="Transfers">
            {slots.transfersSection ?? <WidgetSkeleton label="Transfers" />}
          </section>
        </>
      )}
    </div>
  );
}

interface DashboardLoadingGridProps {
  readonly balanceSlot?: ReactNode;
  readonly filterBar?: ReactNode;
}

function DashboardLoadingGrid({ balanceSlot, filterBar }: DashboardLoadingGridProps) {
  return (
    <>
      <section className="jim-widgets-row" aria-label="Overview" aria-busy>
        <div className="jim-widget-slot">{balanceSlot ?? <WidgetSkeleton label="Balance" />}</div>
        <div className="jim-widget-slot">
          <WidgetSkeleton label="Cashflow" />
        </div>
      </section>
      <section className="jim-charts-row" aria-busy>
        <WidgetSkeleton label="Pie charts" />
      </section>
      {filterBar}
      <section className="jim-table-section" aria-busy>
        <WidgetSkeleton label="Transactions" tall />
      </section>
    </>
  );
}

interface WidgetSkeletonProps {
  readonly label: string;
  readonly tall?: boolean;
}

function WidgetSkeleton({ label, tall = false }: WidgetSkeletonProps) {
  return (
    <div
      className={`jim-widget-skeleton${tall ? ' jim-widget-skeleton--tall' : ''}`}
      role="status"
      aria-label={`${label} loading`}
    >
      <span className="jim-skeleton jim-widget-skeleton__line jim-widget-skeleton__line--title" />
      <span className="jim-skeleton jim-widget-skeleton__line" />
      <span className="jim-skeleton jim-widget-skeleton__line jim-widget-skeleton__line--short" />
    </div>
  );
}
