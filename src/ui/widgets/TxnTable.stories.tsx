import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TxnTable, type TxnTableRow } from './TxnTable';
import type { TransferStatus } from '@/transfers/types';

const rows: TxnTableRow[] = [
  {
    id: 'txn-001',
    date: '2026-05-08',
    original_amount: -42.5,
    original_currency: 'EUR',
    description: 'Supermarket',
    category: 'Groceries',
    account_id: 'acct-checking',
    account_name: 'Checking',
    transaction_id: 'bank-001',
    transfer_id: null,
    deleted_at: null,
    created_at: '2026-05-08T10:00:00Z',
    updated_at: '2026-05-08T10:00:00Z',
    amount_in_main: -42.5,
  },
  {
    id: 'txn-002',
    date: '2026-05-05',
    original_amount: 3800,
    original_currency: 'EUR',
    description: 'Salary May',
    category: 'Salary',
    account_id: 'acct-checking',
    account_name: 'Checking',
    transaction_id: 'bank-002',
    transfer_id: null,
    deleted_at: null,
    created_at: '2026-05-05T09:00:00Z',
    updated_at: '2026-05-05T09:00:00Z',
    amount_in_main: 3800,
  },
  {
    id: 'txn-003',
    date: '2026-05-03',
    original_amount: -200,
    original_currency: 'USD',
    description: 'Online order',
    category: 'Shopping',
    account_id: 'acct-credit',
    account_name: 'Credit Card',
    transaction_id: 'bank-003',
    transfer_id: null,
    deleted_at: null,
    created_at: '2026-05-03T15:00:00Z',
    updated_at: '2026-05-03T15:00:00Z',
    amount_in_main: null,
  },
  {
    id: 'txn-004',
    date: '2026-04-30',
    original_amount: -500,
    original_currency: 'EUR',
    description: 'Transfer out',
    category: 'Transfer',
    account_id: 'acct-checking',
    account_name: 'Checking',
    transaction_id: 'bank-004',
    transfer_id: 'tr-1',
    deleted_at: null,
    created_at: '2026-04-30T08:00:00Z',
    updated_at: '2026-04-30T08:00:00Z',
    amount_in_main: -500,
  },
  {
    id: 'txn-005',
    date: '2026-04-29',
    original_amount: -15.2,
    original_currency: 'EUR',
    description: 'Coffee (deleted)',
    category: 'Dining',
    account_id: 'acct-checking',
    account_name: 'Checking',
    transaction_id: 'bank-005',
    transfer_id: null,
    deleted_at: '2026-05-01T10:00:00Z',
    created_at: '2026-04-29T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    amount_in_main: -15.2,
  },
];

const transferStatus = new Map<string, TransferStatus['kind']>([['txn-004', 'orphan']]);
const ratePending = new Set(['txn-003']);

const meta: Meta<typeof TxnTable> = {
  title: 'F23 / TxnTable',
  component: TxnTable,
  parameters: { layout: 'padded' },
  args: {
    rows,
    mainCurrency: 'EUR',
    transferStatus,
    ratePending,
    onRowClick: fn(),
    onRestore: fn(),
    onRetryFx: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof TxnTable>;

export const Default: Story = {
  name: 'txn-table:default',
};
