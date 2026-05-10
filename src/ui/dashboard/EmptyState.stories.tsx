import type { Meta, StoryObj } from '@storybook/react-vite';
import { Inbox, FilterX, Upload } from 'lucide-react';
import { fn } from 'storybook/test';
import { EmptyState } from './EmptyState';

const meta: Meta<typeof EmptyState> = {
  title: 'Dashboard / EmptyState',
  component: EmptyState,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {
  name: 'empty:default',
  args: {
    title: 'No transactions match the current filters',
    hint: 'Adjust the date range or clear filters to see your data.',
  },
};

export const WithCta: Story = {
  name: 'empty:with-cta',
  args: {
    icon: <Upload size={28} aria-hidden />,
    title: 'No transactions yet',
    hint: 'Import a CSV to get started — sample CSV available in settings.',
    cta: { label: 'Import CSV', onClick: fn(), variant: 'primary' },
  },
};

export const WithoutIcon: Story = {
  name: 'empty:without-icon',
  args: {
    title: 'No transactions match the current filters',
    hint: 'Try a wider date range.',
  },
};

export const LongHint: Story = {
  name: 'empty:long-hint',
  args: {
    icon: <FilterX size={28} aria-hidden />,
    title: 'No transactions match the current filters',
    hint: 'Your active filters narrow the dataset down to zero rows. Clear all filters, widen the date range, or include deleted transactions to see more.',
    cta: { label: 'Clear filters', onClick: fn(), variant: 'secondary' },
  },
};

export const PlainTitleOnly: Story = {
  name: 'empty:title-only',
  args: {
    icon: <Inbox size={28} aria-hidden />,
    title: 'Nothing here yet',
  },
};
