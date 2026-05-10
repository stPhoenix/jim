import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { FilterBar } from './FilterBar';

const meta: Meta<typeof FilterBar> = {
  title: 'F19 / FilterBar',
  component: FilterBar,
  parameters: { layout: 'padded' },
  args: {
    availableAccounts: [
      { id: 'acct-checking', name: 'Checking' },
      { id: 'acct-savings', name: 'Savings' },
      { id: 'acct-credit', name: 'Credit Card' },
    ],
    availableCategories: ['Groceries', 'Dining', 'Salary', 'Rent', 'Transport'],
    availableCurrencies: ['EUR', 'USD', 'GBP'],
    mainCurrency: 'EUR',
    onImportCsv: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof FilterBar>;

export const Default: Story = {
  name: 'filter-bar:default',
};
