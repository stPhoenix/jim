import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TxnTable, type TxnTableRow } from './TxnTable';
import type { TransferStatus } from '@/transfers/types';

function row(
  id: string,
  date: string,
  amount: number,
  currency: string,
  description: string,
  category: string,
  accountId: string,
  accountName: string,
  amountInMain: number | null,
  opts: { deleted?: boolean; transferId?: string } = {},
): TxnTableRow {
  return {
    id,
    date,
    original_amount: amount,
    original_currency: currency,
    description,
    category,
    account_id: accountId,
    account_name: accountName,
    transaction_id: `bank-${id}`,
    transfer_id: opts.transferId ?? null,
    deleted_at: opts.deleted ? '2026-05-01T10:00:00Z' : null,
    created_at: `${date}T10:00:00Z`,
    updated_at: `${date}T10:00:00Z`,
    amount_in_main: amountInMain,
  };
}

const rows: TxnTableRow[] = [
  row(
    'txn-001',
    '2026-05-08',
    -42.5,
    'EUR',
    'Supermarket',
    'Groceries',
    'acct-checking',
    'Checking',
    -42.5,
  ),
  row(
    'txn-002',
    '2026-05-05',
    3800,
    'EUR',
    'Salary May',
    'Salary',
    'acct-checking',
    'Checking',
    3800,
  ),
  row(
    'txn-003',
    '2026-05-03',
    -200,
    'USD',
    'Online order',
    'Shopping',
    'acct-credit',
    'Credit Card',
    null,
  ),
  row(
    'txn-004',
    '2026-04-30',
    -500,
    'EUR',
    'Transfer out',
    'Transfer',
    'acct-checking',
    'Checking',
    -500,
    { transferId: 'tr-1' },
  ),
  row(
    'txn-005',
    '2026-04-29',
    -15.2,
    'EUR',
    'Coffee (deleted)',
    'Dining',
    'acct-checking',
    'Checking',
    -15.2,
    { deleted: true },
  ),
];

const transferStatus = new Map<string, TransferStatus['kind']>([['txn-004', 'orphan']]);
const ratePending = new Set(['txn-003']);

const meta: Meta<typeof TxnTable> = {
  title: 'Widgets / TxnTable',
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

export const Populated: Story = { name: 'txn:populated' };

export const Empty: Story = { name: 'txn:empty', args: { rows: [] } };

export const FilteredEmpty: Story = {
  name: 'txn:filtered-empty',
  args: { rows: [] },
};

export const WithDeletedRows: Story = {
  name: 'txn:with-deleted-rows',
};

export const RatePendingRows: Story = {
  name: 'txn:rate-pending-rows',
  args: { ratePending: new Set(['txn-003', 'txn-004']) },
};

export const LongDescriptions: Story = {
  name: 'txn:long-descriptions',
  args: {
    rows: rows.map((r) => ({
      ...r,
      description: r.description.repeat(5),
    })),
  },
};

export const CompactDensity: Story = {
  name: 'txn:compact-density',
  globals: { jimDensity: 'compact' },
};

export const NarrowViewport: Story = {
  name: 'txn:narrow-viewport',
  globals: { jimViewport: 'narrow' },
};

export const ManyRows: Story = {
  name: 'txn:many-rows',
  args: {
    rows: Array.from({ length: 30 }, (_, i) =>
      row(
        `txn-${i}`,
        `2026-04-${String((i % 28) + 1).padStart(2, '0')}`,
        i % 3 === 0 ? 250 + i : -(20 + i),
        i % 4 === 0 ? 'USD' : 'EUR',
        `Sample txn #${i}`,
        ['Groceries', 'Dining', 'Salary', 'Transport'][i % 4]!,
        'acct-checking',
        'Checking',
        i % 4 === 0 ? null : i % 3 === 0 ? 250 + i : -(20 + i),
      ),
    ),
  },
};
