import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pies } from './Pies';

const meta: Meta<typeof Pies> = {
  title: 'F21 / Pies',
  component: Pies,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    expenseVsIncome: [
      { name: 'Expense', value: 2_540.32 },
      { name: 'Income', value: 4_100.0 },
    ],
    expenseByCategory: [
      { name: 'Groceries', value: 820.45 },
      { name: 'Dining', value: 410.2 },
      { name: 'Rent', value: 1_100.0 },
      { name: 'Transport', value: 209.67 },
    ],
    incomeByCategory: [
      { name: 'Salary', value: 3_800.0 },
      { name: 'Refund', value: 300.0 },
    ],
    ratePending: false,
  },
};
export default meta;

type Story = StoryObj<typeof Pies>;

export const Default: Story = {
  name: 'pies:default',
};
