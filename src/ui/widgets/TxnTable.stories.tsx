import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TxnTable, type TxnTableRow } from './TxnTable';
import type { TransferStatus } from '@/transfers/types';
import { createTxnTableRow } from '@/testing/fixtures';
import { useFinanceFilterStore, DEFAULT_FILTER_STATE } from '@/state/financeFilterStore';

const rows: TxnTableRow[] = [
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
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
      createTxnTableRow(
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
    onBulkDelete: fn(),
  },
};

const LARGE_ROWS: TxnTableRow[] = Array.from({ length: 80 }, (_, i) =>
  createTxnTableRow(
    `lr-${i}`,
    `2026-04-${String((i % 28) + 1).padStart(2, '0')}`,
    i % 3 === 0 ? 250 + i : -(20 + i),
    i % 4 === 0 ? 'USD' : 'EUR',
    [
      'Grocery Coffee',
      'Salary deposit',
      'Cafe Roma',
      'Garage Repair',
      'Transit pass',
      'Pharmacy purchase',
      'Gym subscription',
      'Coffee shop',
    ][i % 8]!,
    ['Groceries', 'Dining', 'Salary', 'Transport'][i % 4]!,
    'acct-checking',
    'Checking',
    i % 4 === 0 ? null : i % 3 === 0 ? 250 + i : -(20 + i),
  ),
);

export const LazyLoadPaging: Story = {
  name: 'txn:lazy-load',
  args: {
    rows: LARGE_ROWS,
    initialPageSize: 10,
    onBulkDelete: fn(),
  },
};

export const FuzzySearchActive: Story = {
  name: 'txn:fuzzy-search-active',
  args: {
    rows: LARGE_ROWS,
    initialPageSize: 100,
    onBulkDelete: fn(),
  },
  decorators: [
    (Story) => {
      useFinanceFilterStore.setState({
        ...DEFAULT_FILTER_STATE,
        descriptionSearch: 'cof',
      });
      return <Story />;
    },
  ],
};

export const DeletedShownToggle: Story = {
  name: 'txn:deleted-shown',
  decorators: [
    (Story) => {
      useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE, includeDeleted: true });
      return <Story />;
    },
  ],
};

export const DeletedHiddenToggle: Story = {
  name: 'txn:deleted-hidden',
  decorators: [
    (Story) => {
      useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE, includeDeleted: false });
      return <Story />;
    },
  ],
};

export const BulkDelete: Story = {
  name: 'txn:bulk-delete',
  args: {
    rows,
    onBulkDelete: fn(),
  },
};

export const BulkEdit: Story = {
  name: 'txn:bulk-edit',
  args: {
    rows,
    onBulkDelete: fn(),
    onBulkEdit: fn(),
  },
};

export const BulkEditPending: Story = {
  name: 'txn:bulk-edit-pending',
  args: {
    rows,
    onBulkDelete: fn(),
    onBulkEdit: () => new Promise<void>(() => undefined) as unknown as void,
  },
};

export const BulkEditWithPaired: Story = {
  name: 'txn:bulk-edit-with-paired',
  args: {
    rows,
    transferStatus: new Map<string, TransferStatus['kind']>([['txn-004', 'paired']]),
    onBulkDelete: fn(),
    onBulkEdit: fn(),
  },
};

export const DirectionMixed: Story = {
  name: 'txn:direction-mixed',
  args: {
    rows: [
      createTxnTableRow(
        'inc-1',
        '2026-05-09',
        1500,
        'EUR',
        'Salary',
        'Salary',
        'acct-checking',
        'Checking',
        1500,
      ),
      createTxnTableRow(
        'inc-2',
        '2026-05-08',
        80,
        'EUR',
        'Refund',
        'Refunds',
        'acct-checking',
        'Checking',
        80,
      ),
      createTxnTableRow(
        'exp-1',
        '2026-05-07',
        -22,
        'EUR',
        'Coffee',
        'Dining',
        'acct-checking',
        'Checking',
        -22,
      ),
      createTxnTableRow(
        'exp-2',
        '2026-05-06',
        -130,
        'EUR',
        'Pharmacy',
        'Health',
        'acct-checking',
        'Checking',
        -130,
      ),
    ],
    onBulkDelete: fn(),
  },
};
