import type { Meta, StoryObj } from '@storybook/react-vite';
import { Suspense } from 'react';
import { FinanceViewShell } from './FinanceViewShell';

const meta: Meta<typeof FinanceViewShell> = {
  title: 'F01 / FinanceViewShell',
  component: FinanceViewShell,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof FinanceViewShell>;

export const Open: Story = {
  name: 'view:open (empty host)',
  render: () => <FinanceViewShell />,
};

function PendingChild(): never {
  throw new Promise<void>(() => undefined);
}

export const Opening: Story = {
  name: 'view:opening (suspense fallback)',
  render: () => (
    <Suspense fallback={<div className="jim-finance-loading">Loading…</div>}>
      <PendingChild />
    </Suspense>
  ),
};
