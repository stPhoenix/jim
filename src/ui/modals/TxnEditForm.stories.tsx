import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TxnEditForm } from './TxnEditForm';

const meta: Meta<typeof TxnEditForm> = {
  title: 'F24 / TxnEditForm',
  component: TxnEditForm,
  parameters: { layout: 'padded' },
  args: {
    mode: 'edit',
    initial: {
      date: '2026-05-08',
      original_amount: -42.5,
      original_currency: 'EUR',
      category: 'Groceries',
      description: 'Supermarket',
      account_id: 'acct-checking',
      transaction_id: 'bank-001',
      transfer_id: '',
    },
    accounts: [
      { id: 'acct-checking', name: 'Checking' },
      { id: 'acct-savings', name: 'Savings' },
      { id: 'acct-credit', name: 'Credit Card' },
    ],
    onSubmit: fn(async () => undefined),
    onSoftDelete: fn(async () => undefined),
    onCancel: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof TxnEditForm>;

export const Default: Story = {
  name: 'txn-edit:default',
};
