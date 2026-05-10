import type { Meta, StoryObj } from '@storybook/react-vite';
import { EmptyState } from './EmptyState';

const meta: Meta<typeof EmptyState> = {
  title: 'F19 / EmptyState',
  component: EmptyState,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {
  name: 'empty-state:default',
  args: {
    title: 'No transactions match the current filters',
    hint: 'Adjust the date range or clear filters to see your data.',
  },
};
