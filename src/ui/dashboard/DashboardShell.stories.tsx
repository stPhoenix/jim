import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { DashboardShell } from './DashboardShell';

const meta: Meta<typeof DashboardShell> = {
  title: 'Dashboard / DashboardShell',
  component: DashboardShell,
  parameters: { layout: 'fullscreen' },
  args: {
    availableAccounts: [
      { id: 'acct-checking', name: 'Checking' },
      { id: 'acct-savings', name: 'Savings' },
    ],
    availableCategories: ['Groceries', 'Dining', 'Salary'],
    availableCurrencies: ['EUR', 'USD'],
    mainCurrency: 'EUR',
    visibleTxnCount: 42,
    onImportCsv: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof DashboardShell>;

const stubSlots = {
  balanceWidget: <div className="jim-widget-stub">[BalanceWidget slot]</div>,
  cashflowWidget: <div className="jim-widget-stub">[CashflowWidget slot]</div>,
  pies: <div className="jim-widget-stub">[Pies slot]</div>,
  table: <div className="jim-widget-stub">[TxnTable slot]</div>,
  transfersSection: <div className="jim-widget-stub">[TransfersSection slot]</div>,
};

export const DefaultSlots: Story = {
  name: 'shell:default-slots',
  args: { slots: stubSlots },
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
};

export const SidebarViewport: Story = {
  name: 'shell:sidebar-viewport',
  globals: { jimViewport: 'sidebar' },
  args: { slots: stubSlots },
};
