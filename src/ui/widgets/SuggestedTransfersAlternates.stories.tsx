import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { CandidatePair, ConfidenceBucket } from '@/transfers/suggestions';
import { SuggestedTransfersAlternates } from './SuggestedTransfersAlternates';
import {
  DEFAULT_TRANSFER_SUGGESTIONS_STATE,
  useTransferSuggestionsStore,
} from '@/state/transferSuggestionsStore';

function pair(
  pairKey: string,
  confidence: ConfidenceBucket,
  outflowId: string,
  inflowId: string,
  overrides: Partial<CandidatePair> = {},
): CandidatePair {
  return {
    pairKey,
    outflow: {
      id: outflowId,
      date: '2026-05-08',
      original_amount: -500,
      original_currency: 'USD',
      description: 'Sending money',
      category: 'Transfer',
      account_id: `acct-${outflowId}`,
      transaction_id: null,
      transfer_id: null,
      deleted_at: null,
      created_at: '',
      updated_at: '',
    },
    inflow: {
      id: inflowId,
      date: '2026-05-09',
      original_amount: 500,
      original_currency: 'USD',
      description: 'transfer in',
      category: 'Transfer',
      account_id: `acct-${inflowId}`,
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
    hints: { keyword: true, accountName: false, last4: false },
    ...overrides,
  };
}

interface HarnessProps {
  readonly focusedKey: string | null;
  readonly candidates: readonly CandidatePair[];
  readonly mainCurrency: string;
  readonly onLink?: (pair: CandidatePair) => void;
}

function Harness(props: HarnessProps) {
  useEffect(() => {
    useTransferSuggestionsStore.setState({
      ...DEFAULT_TRANSFER_SUGGESTIONS_STATE,
      candidates: props.candidates,
      focusedPairKey: props.focusedKey,
    });
  }, [props.candidates, props.focusedKey]);

  const focused = props.candidates.find((c) => c.pairKey === props.focusedKey);
  if (!focused) {
    return <div className="jim-empty-hint">Closed: no focused pair (closed-default story).</div>;
  }
  return (
    <SuggestedTransfersAlternates
      focused={focused}
      mainCurrency={props.mainCurrency}
      onLink={(p) => props.onLink?.(p)}
    />
  );
}

const meta: Meta<typeof Harness> = {
  title: 'Widgets/SuggestedTransfersAlternates',
  component: Harness,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'USD',
    onLink: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof Harness>;

const focused = pair('a|b', 'High', 'a', 'b', { deltaDays: 0 });
const altC = pair('a|c', 'Medium', 'a', 'c', { deltaDays: 1 });
const altD = pair('a|d', 'Low', 'a', 'd', { deltaDays: 2 });

export const ClosedDefault: Story = {
  name: 'closed-default',
  args: { focusedKey: null, candidates: [focused, altC, altD] },
};

export const OpenTwoAlternates: Story = {
  name: 'open-two-alternates',
  args: { focusedKey: 'a|b', candidates: [focused, altC, altD] },
};

export const OpenMixedConfidence: Story = {
  name: 'open-mixed-confidence',
  args: {
    focusedKey: 'a|b',
    candidates: [focused, pair('a|e', 'High', 'a', 'e', { deltaDays: 1 }), altC, altD],
  },
};

export const OpenEmptyNoAlternates: Story = {
  name: 'open-empty-no-alternates',
  args: { focusedKey: 'a|b', candidates: [focused] },
};

export const LinkingPending: Story = {
  name: 'linking-pending',
  args: { focusedKey: 'a|b', candidates: [focused, altC] },
  parameters: {
    docs: {
      description: { story: 'Trigger [Link this] to dispatch the onLink spy.' },
    },
  },
};

export const AutoCollapsedAfterFocusRemoved: Story = {
  name: 'auto-collapsed-after-focus-removed',
  args: { focusedKey: 'a|b', candidates: [altC] },
  parameters: {
    docs: {
      description: {
        story:
          'Focused pair removed from candidates; the panel auto-collapses (story renders empty harness because focusedPair lookup yields null).',
      },
    },
  },
};

export const SwitchedToOtherRow: Story = {
  name: 'switched-to-other-row',
  args: { focusedKey: 'a|c', candidates: [focused, altC, altD] },
};
