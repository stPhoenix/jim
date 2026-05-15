import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import { AlternateRow } from './AlternateRow';

function pair(confidence: ConfidenceBucket, overrides: Partial<CandidatePair> = {}): CandidatePair {
  return {
    pairKey: 'a|c',
    outflow: {
      id: 'a',
      date: '2026-05-08',
      original_amount: -500,
      original_currency: 'USD',
      description: 'Sending money',
      category: 'Transfer',
      account_id: 'acct-out',
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    inflow: {
      id: 'c',
      date: '2026-05-09',
      original_amount: 500,
      original_currency: 'USD',
      description: 'transfer in',
      category: 'Transfer',
      account_id: 'acct-c',
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    outflowAmountMain: -500,
    inflowAmountMain: 500,
    outflowAccountName: 'Chase Checking',
    inflowAccountName: 'Chase Savings',
    deltaDays: 1,
    amountTolerance: 0,
    confidence,
    hints: { keyword: confidence !== 'Low', accountName: false, last4: false },
    ...overrides,
  };
}

const meta: Meta<typeof AlternateRow> = {
  title: 'Widgets/AlternateRow',
  component: AlternateRow,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'USD',
    focusedTxnIds: new Set(['a', 'b']),
    onLink: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof AlternateRow>;

export const High: Story = {
  name: 'high',
  args: { alternate: pair('High', { deltaDays: 0 }) },
};

export const MediumWithHint: Story = {
  name: 'medium-with-hint',
  args: { alternate: pair('Medium') },
};

export const LowNoHint: Story = {
  name: 'low-no-hint',
  args: {
    alternate: pair('Low', {
      deltaDays: 4,
      hints: { keyword: false, accountName: false, last4: false },
    }),
  },
};

export const CrossCurrency: Story = {
  name: 'cross-currency',
  args: {
    alternate: pair('Medium', {
      inflow: {
        ...pair('Medium').inflow,
        original_amount: 460,
        original_currency: 'EUR',
      },
      inflowAmountMain: 506.45,
    }),
  },
};
