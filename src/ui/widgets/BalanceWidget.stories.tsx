import type { Meta, StoryObj } from '@storybook/react-vite';
import { BalanceWidget } from './BalanceWidget';

const accounts = [
  { id: 'acct-checking', name: 'Checking' },
  { id: 'acct-savings', name: 'Savings' },
];

const perAccount = new Map([
  ['acct-checking', { balance: 4321.5, ratePending: false }],
  ['acct-savings', { balance: 12_500.0, ratePending: false }],
]);

const meta: Meta<typeof BalanceWidget> = {
  title: 'F20 / BalanceWidget',
  component: BalanceWidget,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    accounts,
    aggregateBalance: 16_821.5,
    aggregateRatePending: false,
    perAccountBalance: perAccount,
    delta: { absolute: 320.75, percent: 1.94 },
    loading: false,
  },
};
export default meta;

type Story = StoryObj<typeof BalanceWidget>;

export const Default: Story = {
  name: 'balance:default',
};
