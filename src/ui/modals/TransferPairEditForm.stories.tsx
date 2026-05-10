import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransferPairEditForm } from './TransferPairEditForm';
import type { Transaction } from '@/transactions/types';

function half(
  id: string,
  amount: number,
  accountId: string,
  date = '2026-05-01',
  currency = 'EUR',
): Transaction {
  return {
    id,
    date,
    original_amount: amount,
    original_currency: currency,
    description: 'Move to savings',
    category: 'Transfer',
    account_id: accountId,
    transaction_id: `bank-${id}`,
    transfer_id: 'tr-1',
    deleted_at: null,
    created_at: `${date}T08:00:00Z`,
    updated_at: `${date}T08:00:00Z`,
  };
}

const paired: readonly [Transaction, Transaction] = [
  half('txn-out', -1000, 'acct-checking'),
  half('txn-in', 1000, 'acct-savings'),
];

const amountMismatch: readonly [Transaction, Transaction] = [
  half('txn-out', -1000, 'acct-checking'),
  half('txn-in', 950, 'acct-savings'),
];

const currencyMismatch: readonly [Transaction, Transaction] = [
  half('txn-out', -1000, 'acct-checking', '2026-05-01', 'EUR'),
  half('txn-in', 1100, 'acct-savings', '2026-05-01', 'USD'),
];

const dateMismatch: readonly [Transaction, Transaction] = [
  half('txn-out', -1000, 'acct-checking', '2026-05-01'),
  half('txn-in', 1000, 'acct-savings', '2026-05-04'),
];

const accountNameById = new Map([
  ['acct-checking', 'Checking'],
  ['acct-savings', 'Savings'],
]);

const meta: Meta<typeof TransferPairEditForm> = {
  title: 'Modals / TransferPairEditForm',
  component: TransferPairEditForm,
  parameters: { layout: 'padded' },
  args: {
    halves: paired,
    accountNameById,
    onSubmit: fn(async () => undefined),
    onCancel: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof TransferPairEditForm>;

export const ValidPaired: Story = { name: 'pair-edit:valid-paired' };

export const AmountMismatch: Story = {
  name: 'pair-edit:amount-mismatch',
  args: { halves: amountMismatch },
};

export const CurrencyMismatch: Story = {
  name: 'pair-edit:currency-mismatch',
  args: { halves: currencyMismatch },
};

export const DateMismatch: Story = {
  name: 'pair-edit:date-mismatch',
  args: { halves: dateMismatch },
};
