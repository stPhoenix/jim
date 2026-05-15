import type { Meta, StoryObj } from '@storybook/react-vite';
import { ConfidenceBadge } from './ConfidenceBadge';

const meta: Meta<typeof ConfidenceBadge> = {
  title: 'Widgets/ConfidenceBadge',
  component: ConfidenceBadge,
  parameters: { layout: 'centered' },
};
export default meta;

type Story = StoryObj<typeof ConfidenceBadge>;

export const High: Story = { name: 'high', args: { confidence: 'High' } };
export const Medium: Story = { name: 'medium', args: { confidence: 'Medium' } };
export const Low: Story = { name: 'low', args: { confidence: 'Low' } };
