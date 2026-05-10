import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { FinanceViewShell } from './FinanceViewShell';

const meta: Meta<typeof FinanceViewShell> = {
  title: 'F01 / FinanceViewShell',
  component: FinanceViewShell,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof FinanceViewShell>;

export const Loading: Story = {
  name: 'view:loading (skeleton)',
  args: { state: 'loading' },
};

export const DefaultLoading: Story = {
  name: 'view:loading (default)',
  render: () => <FinanceViewShell />,
};

export const Error: Story = {
  name: 'view:error (db load failed)',
  args: {
    state: 'error',
    errorMessage: 'sql-wasm-browser.wasm not found (404)',
    onRetry: fn(),
  },
};
