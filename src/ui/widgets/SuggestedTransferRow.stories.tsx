import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import { SuggestedTransferRow } from './SuggestedTransferRow';

function pair(confidence: ConfidenceBucket, overrides: Partial<CandidatePair> = {}): CandidatePair {
  return {
    pairKey: 'a|b',
    outflow: {
      id: 'a',
      date: '2026-05-08',
      original_amount: -500,
      original_currency: 'USD',
      description: 'Sending money to ***1111',
      category: 'Transfer',
      account_id: 'acct-out',
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    inflow: {
      id: 'b',
      date: '2026-05-08',
      original_amount: 500,
      original_currency: 'USD',
      description: 'Thank you payment',
      category: 'Transfer',
      account_id: 'acct-in',
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    outflowAmountMain: -500,
    inflowAmountMain: 500,
    outflowAccountName: 'Chase Checking',
    inflowAccountName: 'Chase Visa 1111',
    deltaDays: 0,
    amountTolerance: 0,
    confidence,
    hints: { keyword: true, accountName: false, last4: true },
    ...overrides,
  };
}

const meta: Meta<typeof SuggestedTransferRow> = {
  title: 'Widgets/SuggestedTransferRow',
  component: SuggestedTransferRow,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'USD',
    onLink: fn(),
    onSkip: fn(),
    onPickOther: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof SuggestedTransferRow>;

export const HighSameCurrency: Story = {
  name: 'high-same-currency',
  args: { pair: pair('High') },
};

export const MediumWithHint: Story = {
  name: 'medium-with-hint',
  args: {
    pair: pair('Medium', { deltaDays: 1 }),
  },
};

export const LowNoHint: Story = {
  name: 'low-no-hint',
  args: {
    pair: pair('Low', {
      deltaDays: 4,
      hints: { keyword: false, accountName: false, last4: false },
      outflow: {
        ...pair('Low').outflow,
        description: '',
      },
      inflow: {
        ...pair('Low').inflow,
        description: '',
      },
    }),
  },
};

export const CrossCurrencyRow: Story = {
  name: 'cross-currency-row',
  args: {
    pair: pair('Medium', {
      outflow: {
        ...pair('Medium').outflow,
        original_amount: -420,
        original_currency: 'USD',
      },
      inflow: {
        ...pair('Medium').inflow,
        original_amount: 385,
        original_currency: 'EUR',
      },
      outflowAmountMain: -420,
      inflowAmountMain: 419.5,
    }),
  },
};

export const LongDescriptionTruncation: Story = {
  name: 'long-description-truncation',
  args: {
    pair: pair('High', {
      outflow: {
        ...pair('High').outflow,
        description:
          'Very long description that probably overflows the available row width and would normally truncate with ellipsis in the panel layout',
      },
    }),
  },
};

export const LinkDisabledWhilePending: Story = {
  name: 'link-disabled-while-pending',
  args: { pair: pair('High'), disabled: true },
};
