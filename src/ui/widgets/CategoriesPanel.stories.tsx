import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { CategoriesPanel } from './CategoriesPanel';
import { useUiPrefsStore } from '@/state/uiPrefsStore';
import {
  asCategoriesAdapter,
  buildLargeRows,
  EMPTY_ROWS,
  FakeCategoriesAdapter,
  POPULATED_ROWS,
} from '@/testing/categoryAdapterFixtures';

const meta: Meta<typeof CategoriesPanel> = {
  title: 'Widgets / CategoriesPanel',
  component: CategoriesPanel,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div style={{ width: 640 }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof CategoriesPanel>;

function withCollapsed(initial: boolean): (Story: () => JSX.Element) => JSX.Element {
  return (Story) => {
    useEffect(() => {
      useUiPrefsStore.getState().setCategoriesPanelCollapsed(initial);
      return () => useUiPrefsStore.getState().setCategoriesPanelCollapsed(false);
    }, []);
    return <Story />;
  };
}

function makeArgs(fake: FakeCategoriesAdapter) {
  return {
    adapter: asCategoriesAdapter(fake),
    onChange: () => undefined,
    notify: (message: string) => console.warn(message),
  };
}

export const Collapsed: Story = {
  name: 'state:Collapsed',
  decorators: [withCollapsed(true)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS })),
};

export const ExpandedPopulated: Story = {
  name: 'state:Expanded.Populated',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS })),
};

export const ExpandedEmpty: Story = {
  name: 'state:Expanded.Empty',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: EMPTY_ROWS })),
};

export const AddingIdle: Story = {
  name: 'state:Adding.Idle',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS })),
};

export const AddingErrorDuplicate: Story = {
  name: 'state:Adding.Error.Duplicate',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS, failOnAdd: 'duplicate' })),
};

export const AddingErrorTooLong: Story = {
  name: 'state:Adding.Error.TooLong',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS, failOnAdd: 'too-long' })),
};

export const Renaming: Story = {
  name: 'state:Renaming',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS })),
};

export const RenamingError: Story = {
  name: 'state:Renaming.Error',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS, failOnRename: 'duplicate' })),
};

export const RemovingUnusedConfirm: Story = {
  name: 'state:Removing.UnusedConfirm',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS })),
};

export const RemovingInUseConfirm: Story = {
  name: 'state:Removing.InUseConfirm',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS })),
};

export const RemovingError: Story = {
  name: 'state:Removing.Error',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: POPULATED_ROWS, failOnRemove: 'in-use' })),
};

export const SystemRowHighlighted: Story = {
  name: 'state:SystemRow.Highlighted',
  decorators: [withCollapsed(false)],
  args: makeArgs(
    new FakeCategoriesAdapter({
      rows: [
        { name: 'Uncategorized', is_system: true, usageCount: 12 },
        { name: 'Other', usageCount: 3 },
      ],
    }),
  ),
};

export const LargeList200Entries: Story = {
  name: 'state:LargeList.200entries',
  decorators: [withCollapsed(false)],
  args: makeArgs(new FakeCategoriesAdapter({ rows: buildLargeRows(200) })),
};
