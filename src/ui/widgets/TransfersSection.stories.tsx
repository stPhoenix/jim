import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransfersSection } from './TransfersSection';
import { createTransferRow } from '@/testing/fixtures';
import { useFinanceFilterStore, DEFAULT_FILTER_STATE } from '@/state/financeFilterStore';

const paired = createTransferRow('tr-paired', 'paired', { date: '2026-05-01' });
const orphan = createTransferRow('tr-orphan', 'orphan', {
  date: '2026-04-22',
  to_account_id: null,
  to_account_name: null,
  original_amount: 250,
  amount_in_main: 250,
});
const invalid = createTransferRow('tr-invalid', 'invalid', {
  date: '2026-04-15',
  original_amount: 500,
  original_currency: 'USD',
  amount_in_main: null,
  invalid_reasons: ['amount-mismatch', 'date-gap'],
});

const meta: Meta<typeof TransfersSection> = {
  title: 'Widgets / TransfersSection',
  component: TransfersSection,
  parameters: { layout: 'padded' },
  args: {
    rows: [paired, orphan, invalid],
    mainCurrency: 'EUR',
    onRowClick: fn(),
    onBulkDelete: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof TransfersSection>;

export const AllPaired: Story = {
  name: 'transfers:all-paired',
  args: { rows: [paired, createTransferRow('tr-paired-2', 'paired', { date: '2026-04-12' })] },
};

export const Orphans: Story = {
  name: 'transfers:orphans',
  args: {
    rows: [
      orphan,
      createTransferRow('tr-orphan-2', 'orphan', {
        date: '2026-04-09',
        to_account_id: null,
        to_account_name: null,
        original_amount: 250,
        amount_in_main: 250,
      }),
    ],
  },
};

export const Invalid: Story = {
  name: 'transfers:invalid',
  args: { rows: [invalid] },
};

export const Mixed: Story = {
  name: 'transfers:mixed',
};

export const Empty: Story = {
  name: 'transfers:empty',
  args: { rows: [] },
};

export const CompactDensity: Story = {
  name: 'transfers:compact-density',
  globals: { jimDensity: 'compact' },
};

const LARGE_TRANSFERS = Array.from({ length: 60 }, (_, i) =>
  createTransferRow(`bulk-tr-${i}`, i % 6 === 0 ? 'orphan' : 'paired', {
    date: `2026-04-${String((i % 28) + 1).padStart(2, '0')}`,
    description: [
      'Rent transfer',
      'Savings deposit',
      'Coffee jar top-up',
      'Garage rebate',
      'Investment move',
      'Card payoff',
    ][i % 6]!,
    original_amount: 200 + i * 10,
    amount_in_main: 200 + i * 10,
  }),
);

export const LazyLoadPaging: Story = {
  name: 'transfers:lazy-load',
  args: {
    rows: LARGE_TRANSFERS,
    initialPageSize: 10,
    onBulkDelete: fn(),
  },
};

export const FuzzySearchActive: Story = {
  name: 'transfers:fuzzy-search-active',
  args: {
    rows: LARGE_TRANSFERS,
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

export const BulkDelete: Story = {
  name: 'transfers:bulk-delete',
  args: {
    rows: [
      paired,
      createTransferRow('tr-paired-2', 'paired', {
        date: '2026-04-29',
        description: 'Savings deposit',
      }),
      createTransferRow('tr-paired-3', 'paired', {
        date: '2026-04-21',
        description: 'Rent transfer',
      }),
    ],
    onBulkDelete: fn(),
  },
};

export const DeletedShown: Story = {
  name: 'transfers:deleted-shown',
  args: {
    rows: [
      paired,
      createTransferRow('tr-paired-deleted', 'paired', {
        date: '2026-04-12',
        description: 'Old transfer',
        deleted: true,
      }),
    ],
    onBulkDelete: fn(),
  },
  decorators: [
    (Story) => {
      useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE, includeDeleted: true });
      return <Story />;
    },
  ],
};
