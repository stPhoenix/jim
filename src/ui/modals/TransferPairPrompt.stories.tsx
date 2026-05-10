import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { TransferPairPrompt } from './TransferPairPrompt';

const meta: Meta<typeof TransferPairPrompt> = {
  title: 'Modals / TransferPairPrompt',
  component: TransferPairPrompt,
  parameters: { layout: 'padded' },
  args: {
    transferId: 'tr-2026-04-payday-internal',
    onChoose: fn(async () => undefined),
  },
};
export default meta;

type Story = StoryObj<typeof TransferPairPrompt>;

export const OrphanFound: Story = { name: 'prompt:orphan-found' };

export const LongTransferId: Story = {
  name: 'prompt:long-transfer-id',
  args: { transferId: 'tr-2026-04-30-checking-to-savings-internal-payday-batch-3' },
};

export const NarrowViewport: Story = {
  name: 'prompt:narrow-viewport',
  globals: { jimViewport: 'narrow' },
};
