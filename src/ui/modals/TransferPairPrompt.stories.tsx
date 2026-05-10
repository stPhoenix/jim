import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransferPairPrompt } from './TransferPairPrompt';

const meta: Meta<typeof TransferPairPrompt> = {
  title: 'F26 / TransferPairPrompt',
  component: TransferPairPrompt,
  parameters: { layout: 'padded' },
  args: {
    transferId: 'tr-2026-04-payday-internal',
    onChoose: fn(async () => undefined),
  },
};
export default meta;

type Story = StoryObj<typeof TransferPairPrompt>;

export const Default: Story = {
  name: 'transfer-prompt:default',
};
