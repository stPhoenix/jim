import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pies } from './Pies';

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

const meta: Meta<typeof Pies> = {
  title: 'Widgets / Pies',
  component: Pies,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    expenseVsIncome: EXP_VS_INC,
    expenseByCategory: EXP_BY_CAT,
    incomeByCategory: INC_BY_CAT,
    ratePending: false,
  },
};
export default meta;

type Story = StoryObj<typeof Pies>;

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
