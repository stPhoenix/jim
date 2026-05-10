import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { FilterBar } from './FilterBar';
import { useFinanceFilterStore, DEFAULT_FILTER_STATE } from '@/state/financeFilterStore';

const ACCOUNTS = [
  { id: 'acct-checking', name: 'Checking' },
  { id: 'acct-savings', name: 'Savings' },
  { id: 'acct-credit', name: 'Credit Card' },
];

const CATEGORIES = ['Groceries', 'Dining', 'Salary', 'Rent', 'Transport', 'Subscriptions'];
const CURRENCIES = ['EUR', 'USD', 'GBP'];

const baseArgs = {
  availableAccounts: ACCOUNTS,
  availableCategories: CATEGORIES,
  availableCurrencies: CURRENCIES,
  mainCurrency: 'EUR',
  onImportCsv: fn(),
};

const meta: Meta<typeof FilterBar> = {
  title: 'Dashboard / FilterBar',
  component: FilterBar,
  parameters: { layout: 'padded' },
  args: baseArgs,
  decorators: [
    (Story, ctx) => {
      const seed =
        (ctx.parameters as { filterSeed?: Partial<typeof DEFAULT_FILTER_STATE> })?.filterSeed ??
        DEFAULT_FILTER_STATE;
      useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE, ...seed });
      return <Story />;
    },
  ],
};
export default meta;

type Story = StoryObj<typeof FilterBar>;

export const Idle: Story = {
  name: 'filter:idle',
};

export const FewActive: Story = {
  name: 'filter:few-active',
  parameters: {
    filterSeed: { accounts: ['acct-checking'], categories: ['Groceries'] },
  },
};

export const ManyActive: Story = {
  name: 'filter:many-active',
  parameters: {
    filterSeed: {
      accounts: ['acct-checking', 'acct-savings'],
      categories: ['Groceries', 'Dining', 'Transport'],
      currencies: ['EUR', 'USD'],
      includeDeleted: true,
    },
  },
};

export const Disabled: Story = {
  name: 'filter:disabled',
  args: { disabled: true },
};

export const NoOptions: Story = {
  name: 'filter:no-options',
  args: {
    availableAccounts: [],
    availableCategories: [],
    availableCurrencies: [],
  },
};

export const SidebarViewport: Story = {
  name: 'filter:sidebar-viewport',
  globals: { jimViewport: 'sidebar' },
};

export const WideViewport: Story = {
  name: 'filter:wide-viewport',
  globals: { jimViewport: 'wide' },
};
