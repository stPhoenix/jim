import type { Meta, StoryObj } from '@storybook/react-vite';
import { CashflowWidget } from './CashflowWidget';
import { DEFAULT_CASHFLOW_BUCKETS } from '@/testing/fixtures';
import {
  CANVAS_PALETTE_IDS,
  DEFAULT_CANVAS_PALETTE_ID,
  getChartPalette,
  type CanvasPaletteId,
} from '@/charts/colorPalette';
import type { CashflowBucket } from '@/charts/cashflowData';

interface CashflowStoryArgs {
  readonly mainCurrency: string;
  readonly paletteId: CanvasPaletteId;
  readonly buckets: readonly CashflowBucket[];
  readonly ratePending: boolean;
}

function CashflowStory(args: CashflowStoryArgs) {
  return (
    <CashflowWidget
      mainCurrency={args.mainCurrency}
      palette={getChartPalette(args.paletteId)}
      buckets={args.buckets}
      ratePending={args.ratePending}
    />
  );
}

const meta: Meta<typeof CashflowStory> = {
  title: 'Widgets / CashflowWidget',
  component: CashflowStory,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    paletteId: DEFAULT_CANVAS_PALETTE_ID,
    buckets: DEFAULT_CASHFLOW_BUCKETS,
    ratePending: false,
  },
  argTypes: {
    paletteId: { control: 'select', options: CANVAS_PALETTE_IDS },
  },
};
export default meta;

type Story = StoryObj<typeof CashflowStory>;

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
  args: { buckets: [DEFAULT_CASHFLOW_BUCKETS[5]!] },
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
