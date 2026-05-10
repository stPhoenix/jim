import type { Meta, StoryObj } from '@storybook/react-vite';
import { CashflowWidget } from './CashflowWidget';

const meta: Meta<typeof CashflowWidget> = {
  title: 'F22 / CashflowWidget',
  component: CashflowWidget,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    buckets: [
      { month: '2025-12', income: 3_900, expense: 2_300, net: 1_600 },
      { month: '2026-01', income: 4_100, expense: 2_540, net: 1_560 },
      { month: '2026-02', income: 4_050, expense: 2_780, net: 1_270 },
      { month: '2026-03', income: 4_200, expense: 2_410, net: 1_790 },
      { month: '2026-04', income: 4_150, expense: 2_650, net: 1_500 },
      { month: '2026-05', income: 4_300, expense: 2_540, net: 1_760 },
    ],
    ratePending: false,
  },
};
export default meta;

type Story = StoryObj<typeof CashflowWidget>;

export const Default: Story = {
  name: 'cashflow:default',
};
