import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { BulkEditForm } from '@/ui/modals/BulkEditForm';
import { DEFAULT_ACCOUNT_OPTIONS, DEFAULT_CATEGORIES } from '@/testing/fixtures';

const meta: Meta<typeof BulkEditForm> = {
  title: 'Modals / BulkEditForm',
  component: BulkEditForm,
  parameters: { layout: 'padded' },
  args: {
    initial: { count: 3, pairedCount: 0 },
    categories: DEFAULT_CATEGORIES,
    accounts: DEFAULT_ACCOUNT_OPTIONS,
    pairedConflictsByField: { account: false, type: false },
    onSubmit: fn(async () => undefined),
    onCancel: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof BulkEditForm>;

export const Idle: Story = {
  name: 'idle',
};

export const DirtyCategoryOnly: Story = {
  name: 'dirty-category-only',
  parameters: { docs: { description: { story: 'User has set category only.' } } },
};

export const DirtyAccountNoConflict: Story = {
  name: 'dirty-account-no-conflict',
  args: { initial: { count: 3, pairedCount: 0 } },
};

export const DirtyConflictAccount: Story = {
  name: 'dirty-conflict-account',
  args: {
    initial: { count: 5, pairedCount: 2 },
    pairedConflictsByField: { account: true, type: false },
  },
};

export const DirtyConflictType: Story = {
  name: 'dirty-conflict-type',
  args: {
    initial: { count: 5, pairedCount: 2 },
    pairedConflictsByField: { account: false, type: true },
  },
};

export const DirtyConflictBoth: Story = {
  name: 'dirty-conflict-both',
  args: {
    initial: { count: 5, pairedCount: 2 },
    pairedConflictsByField: { account: true, type: true },
  },
};

export const AllPaired: Story = {
  name: 'all-paired',
  args: {
    initial: { count: 4, pairedCount: 4 },
    pairedConflictsByField: { account: true, type: true },
  },
};

export const Submitting: Story = {
  name: 'submitting',
  args: {
    onSubmit: () => new Promise<void>(() => undefined),
  },
};

export const SchemaError: Story = {
  name: 'schema-error',
  args: {
    initial: { count: 0, pairedCount: 0 },
  },
};
