import type { Meta, StoryObj } from '@storybook/react-vite';
import { CashflowWidget } from './CashflowWidget';

const BUCKETS = [
  { month: '2025-12', income: 3_900, expense: 2_300, net: 1_600 },
  { month: '2026-01', income: 4_100, expense: 2_540, net: 1_560 },
  { month: '2026-02', income: 4_050, expense: 2_780, net: 1_270 },
  { month: '2026-03', income: 4_200, expense: 2_410, net: 1_790 },
  { month: '2026-04', income: 4_150, expense: 2_650, net: 1_500 },
  { month: '2026-05', income: 4_300, expense: 2_540, net: 1_760 },
];

const meta: Meta<typeof CashflowWidget> = {
  title: 'Widgets / CashflowWidget',
  component: CashflowWidget,
  parameters: { layout: 'padded' },
  args: { mainCurrency: 'EUR', buckets: BUCKETS, ratePending: false },
};
export default meta;

type Story = StoryObj<typeof CashflowWidget>;

export const Populated: Story = { name: 'cashflow:populated' };

export const FxPending: Story = {
  name: 'cashflow:fx-pending',
  args: { ratePending: true },
};

export const Empty: Story = {
  name: 'cashflow:empty',
  args: { buckets: [] },
};

export const SingleMonth: Story = {
  name: 'cashflow:single-month',
  args: { buckets: [BUCKETS[5]!] },
};

export const TwentyFourMonths: Story = {
  name: 'cashflow:24-months',
  args: {
    buckets: Array.from({ length: 24 }, (_, i) => ({
      month: `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
      income: 3_500 + Math.sin(i) * 800,
      expense: 2_200 + Math.cos(i) * 600,
      net: 1_300 + Math.sin(i / 2) * 400,
    })),
  },
};

export const NarrowViewport: Story = {
  name: 'cashflow:narrow-viewport',
  globals: { jimViewport: 'narrow' },
};
