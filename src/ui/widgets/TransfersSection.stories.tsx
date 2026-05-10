import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransfersSection } from './TransfersSection';
import type { TransferRow } from '@/transfers/transferRows';

const paired: TransferRow = {
  transfer_id: 'tr-paired',
  status: 'paired',
  date: '2026-05-01',
  from_account_id: 'acct-checking',
  to_account_id: 'acct-savings',
  from_account_name: 'Checking',
  to_account_name: 'Savings',
  original_amount: 1000,
  original_currency: 'EUR',
  amount_in_main: 1000,
};

const orphan: TransferRow = {
  transfer_id: 'tr-orphan',
  status: 'orphan',
  date: '2026-04-22',
  from_account_id: 'acct-checking',
  to_account_id: null,
  from_account_name: 'Checking',
  to_account_name: null,
  original_amount: 250,
  original_currency: 'EUR',
  amount_in_main: 250,
};

const invalid: TransferRow = {
  transfer_id: 'tr-invalid',
  status: 'invalid',
  date: '2026-04-15',
  from_account_id: 'acct-checking',
  to_account_id: 'acct-savings',
  from_account_name: 'Checking',
  to_account_name: 'Savings',
  original_amount: 500,
  original_currency: 'USD',
  amount_in_main: null,
  invalid_reasons: ['amount-mismatch', 'date-gap'],
};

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
  args: { rows: [paired, { ...paired, transfer_id: 'tr-paired-2', date: '2026-04-12' }] },
};

export const Orphans: Story = {
  name: 'transfers:orphans',
  args: { rows: [orphan, { ...orphan, transfer_id: 'tr-orphan-2', date: '2026-04-09' }] },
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
