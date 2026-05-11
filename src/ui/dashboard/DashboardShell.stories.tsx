import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { DashboardShell } from './DashboardShell';
import { BalanceCard } from '@/ui/widgets/BalanceCard';
import {
  DEFAULT_ACCOUNT_OPTIONS,
  DEFAULT_NOTIFICATION_ENTRIES,
  DEFAULT_PER_ACCOUNT_BALANCE,
} from '@/testing/fixtures';
import { useNotificationsStore } from '@/state/notificationsStore';

const meta: Meta<typeof DashboardShell> = {
  title: 'Dashboard / DashboardShell',
  component: DashboardShell,
  parameters: { layout: 'fullscreen' },
  args: {
    availableAccounts: DEFAULT_ACCOUNT_OPTIONS.slice(0, 2),
    availableCategories: ['Groceries', 'Dining', 'Salary'],
    availableCurrencies: ['EUR', 'USD'],
    mainCurrency: 'EUR',
    visibleTxnCount: 42,
    onImportCsv: fn(),
    onDownloadSample: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof DashboardShell>;

const stubSlots = {
  balanceWidget: (
    <BalanceCard
      mainCurrency="EUR"
      accounts={DEFAULT_ACCOUNT_OPTIONS}
      aggregateBalance={15_975.88}
      aggregateRatePending={false}
      perAccountBalance={DEFAULT_PER_ACCOUNT_BALANCE}
      delta={{ absolute: 1_240.16, percent: 8.42 }}
    />
  ),
  cashflowWidget: <div className="jim-widget-stub">[CashflowWidget slot]</div>,
  pies: <div className="jim-widget-stub">[Pies slot]</div>,
  table: <div className="jim-widget-stub">[TxnTable slot]</div>,
  transfersSection: <div className="jim-widget-stub">[TransfersSection slot]</div>,
};

function NotificationsSeeder({ children }: { readonly children: React.ReactNode }) {
  useEffect(() => {
    useNotificationsStore.setState({ entries: DEFAULT_NOTIFICATION_ENTRIES });
    return () => useNotificationsStore.setState({ entries: [] });
  }, []);
  return <>{children}</>;
}

const seededDecorator = (Story: React.ComponentType) => (
  <NotificationsSeeder>
    <Story />
  </NotificationsSeeder>
);

export const DefaultSlots: Story = {
  name: 'shell:default-slots',
  args: { slots: stubSlots },
  decorators: [seededDecorator],
};

export const EmptyFiltered: Story = {
  name: 'shell:empty-filtered',
  args: {
    visibleTxnCount: 0,
    hasAnyData: true,
  },
};

export const EmptyNoData: Story = {
  name: 'shell:empty-no-data',
  args: {
    availableAccounts: [],
    availableCategories: [],
    availableCurrencies: [],
    visibleTxnCount: 0,
    hasAnyData: false,
  },
};

export const Loading: Story = {
  name: 'shell:loading',
  args: {
    visibleTxnCount: 0,
    loading: true,
  },
};

export const NoFilterBarActions: Story = {
  name: 'shell:no-filter-actions',
  args: { slots: stubSlots, onImportCsv: undefined },
  decorators: [seededDecorator],
};

export const SidebarViewport: Story = {
  name: 'shell:sidebar-viewport',
  globals: { jimViewport: 'sidebar' },
  args: { slots: stubSlots },
  decorators: [seededDecorator],
};
