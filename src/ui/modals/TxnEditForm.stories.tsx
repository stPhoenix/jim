import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TxnEditForm } from './TxnEditForm';

const baseInitial = {
  date: '2026-05-08',
  original_amount: -42.5,
  original_currency: 'EUR',
  category: 'Groceries',
  description: 'Supermarket',
  account_id: 'acct-checking',
  transaction_id: 'bank-001',
  transfer_id: '',
};

const meta: Meta<typeof TxnEditForm> = {
  title: 'Modals / TxnEditForm',
  component: TxnEditForm,
  parameters: { layout: 'padded' },
  args: {
    mode: 'edit',
    initial: baseInitial,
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

export const Idle: Story = { name: 'edit:idle' };

export const CreateMode: Story = {
  name: 'edit:create',
  args: { mode: 'create', initial: { ...baseInitial, original_amount: 0, description: '' } },
};

export const InvalidAmount: Story = {
  name: 'edit:invalid-amount',
  args: { initial: { ...baseInitial, original_amount: 0 } },
};

export const InvalidCurrency: Story = {
  name: 'edit:invalid-currency',
  args: { initial: { ...baseInitial, original_currency: 'EURO' } },
};

export const TransferPaired: Story = {
  name: 'edit:transfer-paired',
  args: { initial: { ...baseInitial, transfer_id: 'tr-paired-1' } },
};

export const WithoutDelete: Story = {
  name: 'edit:without-delete',
  args: { onSoftDelete: undefined },
};

export const NarrowViewport: Story = {
  name: 'edit:narrow-viewport',
  globals: { jimViewport: 'narrow' },
};
