import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pies } from './Pies';
import {
  CANVAS_PALETTE_IDS,
  CHART_PALETTES,
  DEFAULT_CANVAS_PALETTE_ID,
  getChartPalette,
  type CanvasPaletteId,
} from '@/charts/colorPalette';

const EXP_VS_INC = [
  { name: 'Expense', value: 2_540.32 },
  { name: 'Income', value: 4_100.0 },
];

const EXP_BY_CAT = [
  { name: 'Groceries', value: 820.45 },
  { name: 'Dining', value: 410.2 },
  { name: 'Rent', value: 1_100.0 },
  { name: 'Transport', value: 209.67 },
];

const INC_BY_CAT = [
  { name: 'Salary', value: 3_800.0 },
  { name: 'Refund', value: 300.0 },
];

interface PiesStoryArgs {
  readonly mainCurrency: string;
  readonly paletteId: CanvasPaletteId;
  readonly expenseVsIncome: typeof EXP_VS_INC;
  readonly expenseByCategory: typeof EXP_BY_CAT;
  readonly incomeByCategory: typeof INC_BY_CAT;
  readonly ratePending: boolean;
}

function PiesStory(args: PiesStoryArgs) {
  return (
    <Pies
      mainCurrency={args.mainCurrency}
      palette={getChartPalette(args.paletteId)}
      expenseVsIncome={args.expenseVsIncome}
      expenseByCategory={args.expenseByCategory}
      incomeByCategory={args.incomeByCategory}
      ratePending={args.ratePending}
    />
  );
}

const meta: Meta<typeof PiesStory> = {
  title: 'Widgets / Pies',
  component: PiesStory,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    paletteId: DEFAULT_CANVAS_PALETTE_ID,
    expenseVsIncome: EXP_VS_INC,
    expenseByCategory: EXP_BY_CAT,
    incomeByCategory: INC_BY_CAT,
    ratePending: false,
  },
  argTypes: {
    paletteId: {
      control: 'select',
      options: CANVAS_PALETTE_IDS,
      mapping: Object.fromEntries(CANVAS_PALETTE_IDS.map((id) => [id, id])),
      description: 'Palette preset',
      table: {
        type: { summary: CANVAS_PALETTE_IDS.map((id) => CHART_PALETTES[id].label).join(' | ') },
      },
    },
  },
};
export default meta;

type Story = StoryObj<typeof PiesStory>;

export const Populated: Story = { name: 'pies:populated' };

export const FxPending: Story = {
  name: 'pies:fx-pending',
  args: { ratePending: true },
};

export const EmptyAll: Story = {
  name: 'pies:empty-all',
  args: {
    expenseVsIncome: [],
    expenseByCategory: [],
    incomeByCategory: [],
  },
};

export const ExpenseOnly: Story = {
  name: 'pies:expense-only',
  args: { incomeByCategory: [] },
};

export const IncomeOnly: Story = {
  name: 'pies:income-only',
  args: { expenseByCategory: [], expenseVsIncome: [{ name: 'Income', value: 4_100 }] },
};

export const LongCategoryNames: Story = {
  name: 'pies:long-category-names',
  args: {
    expenseByCategory: [
      { name: 'Monthly subscriptions and recurring fees', value: 320 },
      { name: 'Home maintenance and repairs', value: 1_400 },
      { name: 'Restaurants — casual dining and takeout', value: 600 },
    ],
  },
};

export const NarrowViewport: Story = {
  name: 'pies:narrow-viewport',
  globals: { jimViewport: 'narrow' },
};

export const ClickableExpenseVsIncome: Story = {
  name: 'pies:clickable-expense-vs-income',
  parameters: {
    docs: {
      description: {
        story:
          'Click a slice of the expense-vs-income pie to toggle the direction filter. Click again to clear.',
      },
    },
  },
};
