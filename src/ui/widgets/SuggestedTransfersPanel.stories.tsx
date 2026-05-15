import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import { SuggestedTransfersPanel } from './SuggestedTransfersPanel';
import {
  DEFAULT_TRANSFER_SUGGESTIONS_STATE,
  useTransferSuggestionsStore,
} from '@/state/transferSuggestionsStore';
import { useSuggestionSettingsStore } from '@/state/suggestionSettingsStore';
import { useUiPrefsStore, DEFAULT_UI_PREFS } from '@/state/uiPrefsStore';

function pair(
  pairKey: string,
  confidence: ConfidenceBucket,
  overrides: Partial<CandidatePair> = {},
): CandidatePair {
  const [aId, bId] = pairKey.split('|') as [string, string];
  return {
    pairKey,
    outflow: {
      id: aId,
      date: '2026-05-08',
      original_amount: -500,
      original_currency: 'USD',
      description: 'Sending money to ***1111',
      category: 'Transfer',
      account_id: `acct-${aId}`,
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    inflow: {
      id: bId,
      date: '2026-05-08',
      original_amount: 500,
      original_currency: 'USD',
      description: 'Thank you payment',
      category: 'Transfer',
      account_id: `acct-${bId}`,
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

interface HarnessProps {
  readonly windowDays: number;
  readonly candidates: readonly CandidatePair[];
  readonly collapsed: boolean;
  readonly mainCurrency: string;
  readonly onLink?: (pair: CandidatePair) => void;
}

function Harness(props: HarnessProps) {
  useEffect(() => {
    useTransferSuggestionsStore.setState({
      ...DEFAULT_TRANSFER_SUGGESTIONS_STATE,
      candidates: props.candidates,
    });
    useSuggestionSettingsStore.getState().hydrate({
      transferSuggestionWindowDays: props.windowDays,
    });
    useUiPrefsStore.getState().hydrate({
      ...DEFAULT_UI_PREFS,
      transferSuggestionsCollapsed: props.collapsed,
    });
  }, [props.candidates, props.windowDays, props.collapsed]);

  return (
    <SuggestedTransfersPanel mainCurrency={props.mainCurrency} onLink={(p) => props.onLink?.(p)} />
  );
}

const meta: Meta<typeof Harness> = {
  title: 'Widgets/SuggestedTransfersPanel',
  component: Harness,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'USD',
    collapsed: false,
    onLink: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof Harness>;

export const HiddenD0: Story = {
  name: 'hidden-D0',
  args: { windowDays: 0, candidates: [] },
};

export const ExpandedEmptyD5: Story = {
  name: 'expanded-empty-D5',
  args: { windowDays: 5, candidates: [] },
};

export const ExpandedPopulated3Mixed: Story = {
  name: 'expanded-populated-3-mixed-confidence',
  args: {
    windowDays: 5,
    candidates: [
      pair('a|b', 'High'),
      pair('c|d', 'Medium', { deltaDays: 1 }),
      pair('e|f', 'Low', { deltaDays: 3 }),
    ],
  },
};

export const ExpandedPopulated200Perf: Story = {
  name: 'expanded-populated-200-perf',
  args: {
    windowDays: 5,
    candidates: Array.from({ length: 200 }, (_, i) =>
      pair(`out-${i}|in-${i}`, i % 3 === 0 ? 'High' : i % 3 === 1 ? 'Medium' : 'Low', {
        outflow: {
          ...pair(`out-${i}|in-${i}`, 'Low').outflow,
          original_amount: -(100 + i),
        },
        inflow: {
          ...pair(`out-${i}|in-${i}`, 'Low').inflow,
          original_amount: 100 + i,
        },
        outflowAmountMain: -(100 + i),
        inflowAmountMain: 100 + i,
      }),
    ),
  },
};

export const CollapsedWithCountBadge: Story = {
  name: 'collapsed-with-count-badge',
  args: {
    windowDays: 5,
    collapsed: true,
    candidates: [pair('a|b', 'High'), pair('c|d', 'Medium')],
  },
};

export const PopulatedCrossCurrency: Story = {
  name: 'populated-cross-currency',
  args: {
    windowDays: 5,
    candidates: [
      pair('x|y', 'Medium', {
        outflow: {
          ...pair('x|y', 'Medium').outflow,
          original_amount: -420,
          original_currency: 'USD',
        },
        inflow: {
          ...pair('x|y', 'Medium').inflow,
          original_amount: 385,
          original_currency: 'EUR',
        },
        outflowAmountMain: -420,
        inflowAmountMain: 419.5,
      }),
    ],
  },
};

export const PopulatedAfterSkip: Story = {
  name: 'populated-after-skip',
  args: {
    windowDays: 5,
    candidates: [pair('a|b', 'High')],
  },
  parameters: {
    docs: {
      description: {
        story: 'Click Skip to filter the row out for the session via the live `addSkip` action.',
      },
    },
  },
};

export const PopulatedAfterLinkRemoved: Story = {
  name: 'populated-after-link-removed',
  args: {
    windowDays: 5,
    candidates: [pair('a|b', 'High')],
  },
  parameters: {
    docs: {
      description: {
        story:
          'Click Link to dispatch the onLink spy (real flow goes through F04 + forgetPair in the runtime).',
      },
    },
  },
};

export const PopulatedWithPickOtherStub: Story = {
  name: 'populated-with-pick-other-stub',
  args: {
    windowDays: 5,
    candidates: [
      pair('a|b', 'High'),
      pair('a|c', 'Medium', {
        inflow: {
          ...pair('a|c', 'Medium').inflow,
          account_id: 'acct-c',
        },
        inflowAccountName: 'Alt Counterparty',
      }),
    ],
  },
};
