import type { Meta, StoryObj } from '@storybook/react-vite';
import { BalanceWidget } from './BalanceWidget';

const accounts = [
  { id: 'acct-checking', name: 'Checking' },
  { id: 'acct-savings', name: 'Savings' },
  { id: 'acct-credit', name: 'Credit Card' },
];

const perAccount = new Map([
  ['acct-checking', { balance: 4_321.5, ratePending: false }],
  ['acct-savings', { balance: 12_500.0, ratePending: false }],
  ['acct-credit', { balance: -845.62, ratePending: true }],
]);

const meta: Meta<typeof BalanceWidget> = {
  title: 'Widgets / BalanceWidget',
  component: BalanceWidget,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    accounts,
    aggregateBalance: 15_975.88,
    aggregateRatePending: false,
    perAccountBalance: perAccount,
    delta: { absolute: 1_240.16, percent: 8.42 },
    loading: false,
  },
};
export default meta;

type Story = StoryObj<typeof BalanceWidget>;

export const Populated: Story = {
  name: 'balance:populated',
};

export const Loading: Story = {
  name: 'balance:loading',
  args: { loading: true },
};

export const Empty: Story = {
  name: 'balance:empty',
  args: {
    accounts: [],
    aggregateBalance: 0,
    perAccountBalance: new Map(),
    delta: null,
  },
};

export const NegativeDelta: Story = {
  name: 'balance:negative-delta',
  args: { delta: { absolute: -2_120.55, percent: -7.4 } },
};

export const RatePendingAggregate: Story = {
  name: 'balance:rate-pending-aggregate',
  args: { aggregateRatePending: true },
};

export const RatePendingPerAccount: Story = {
  name: 'balance:rate-pending-per-account',
  args: {
    perAccountBalance: new Map([
      ['acct-checking', { balance: 4_321.5, ratePending: false }],
      ['acct-savings', { balance: 12_500.0, ratePending: true }],
      ['acct-credit', { balance: -845.62, ratePending: true }],
    ]),
  },
};

export const SingleAccount: Story = {
  name: 'balance:single-account',
  args: {
    accounts: [{ id: 'acct-checking', name: 'Checking' }],
    aggregateBalance: 4_321.5,
    perAccountBalance: new Map([['acct-checking', { balance: 4_321.5, ratePending: false }]]),
    delta: { absolute: 120.5, percent: 2.9 },
  },
};

export const ManyAccounts: Story = {
  name: 'balance:many-accounts',
  args: {
    accounts: Array.from({ length: 8 }, (_, i) => ({
      id: `acct-${i}`,
      name: `Account ${i + 1}`,
    })),
    perAccountBalance: new Map(
      Array.from({ length: 8 }, (_, i) => [
        `acct-${i}`,
        { balance: 1000 * (i + 1) * (i % 2 === 0 ? 1 : -0.4), ratePending: false },
      ]),
    ),
    aggregateBalance: 12_500,
    delta: { absolute: 220, percent: 1.8 },
  },
};
