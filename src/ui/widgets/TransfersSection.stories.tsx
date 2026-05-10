import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransfersSection } from './TransfersSection';
import { createTransferRow } from '@/testing/fixtures';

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
