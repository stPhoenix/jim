import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { DashboardShell } from './DashboardShell';

const meta: Meta<typeof DashboardShell> = {
  title: 'F19 / DashboardShell',
  component: DashboardShell,
  parameters: { layout: 'padded' },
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
    slots: {
      balanceWidget: <div className="jim-widget-stub">[BalanceWidget slot]</div>,
      cashflowWidget: <div className="jim-widget-stub">[CashflowWidget slot]</div>,
      pies: <div className="jim-widget-stub">[Pies slot]</div>,
      table: <div className="jim-widget-stub">[TxnTable slot]</div>,
      transfersSection: <div className="jim-widget-stub">[TransfersSection slot]</div>,
    },
  },
};
export default meta;

type Story = StoryObj<typeof DashboardShell>;

export const Default: Story = {
  name: 'dashboard:default',
};
