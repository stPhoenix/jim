import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransferPairEditForm } from './TransferPairEditForm';
import type { Transaction } from '@/transactions/types';

const halves: readonly [Transaction, Transaction] = [
  {
    id: 'txn-out',
    date: '2026-05-01',
    original_amount: -1000,
    original_currency: 'EUR',
    description: 'Move to savings',
    category: 'Transfer',
    account_id: 'acct-checking',
    transaction_id: 'bank-out',
    transfer_id: 'tr-1',
    deleted_at: null,
    created_at: '2026-05-01T08:00:00Z',
    updated_at: '2026-05-01T08:00:00Z',
  },
  {
    id: 'txn-in',
    date: '2026-05-01',
    original_amount: 1000,
    original_currency: 'EUR',
    description: 'Move to savings',
    category: 'Transfer',
    account_id: 'acct-savings',
    transaction_id: 'bank-in',
    transfer_id: 'tr-1',
    deleted_at: null,
    created_at: '2026-05-01T08:00:00Z',
    updated_at: '2026-05-01T08:00:00Z',
  },
];

const accountNameById = new Map([
  ['acct-checking', 'Checking'],
  ['acct-savings', 'Savings'],
]);

const meta: Meta<typeof TransferPairEditForm> = {
  title: 'F26 / TransferPairEditForm',
  component: TransferPairEditForm,
  parameters: { layout: 'padded' },
  args: {
    halves,
    accountNameById,
    onSubmit: fn(async () => undefined),
    onCancel: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof TransferPairEditForm>;

export const Default: Story = {
  name: 'transfer-pair-edit:default',
};
