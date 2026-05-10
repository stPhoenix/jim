import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { NotificationsPanel } from './NotificationsPanel';
import {
  DEFAULT_NOTIFICATION_ENTRIES,
  DEFAULT_OVERFLOW_NOTIFICATIONS,
  DEFAULT_RUNNING_NOTIFICATION,
} from '@/testing/fixtures';
import type { NotificationEntry } from '@/state/notificationsStore';

const meta: Meta<typeof NotificationsPanel> = {
  title: 'Widgets / NotificationsPanel',
  component: NotificationsPanel,
  parameters: { layout: 'padded' },
  args: {
    entries: DEFAULT_NOTIFICATION_ENTRIES,
    onDismiss: fn(),
    onClearAll: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ height: 220, width: 320, display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof NotificationsPanel>;

export const Empty: Story = {
  name: 'notifications:empty',
  args: { entries: [] },
};

export const OneRunning: Story = {
  name: 'notifications:one-running',
  args: { entries: [DEFAULT_RUNNING_NOTIFICATION] },
};

export const MixedTones: Story = {
  name: 'notifications:mixed-tones',
};

export const OverflowScroll: Story = {
  name: 'notifications:overflow-scroll',
  args: { entries: DEFAULT_OVERFLOW_NOTIFICATIONS },
};

export const Interactive: Story = {
  name: 'notifications:interactive',
  render: () => <InteractiveDemo />,
};

function InteractiveDemo() {
  const [entries, setEntries] = useState<readonly NotificationEntry[]>(
    DEFAULT_NOTIFICATION_ENTRIES,
  );
  return (
    <NotificationsPanel
      entries={entries}
      onDismiss={(id) => setEntries((es) => es.filter((e) => e.id !== id))}
      onClearAll={() => setEntries([])}
    />
  );
}
