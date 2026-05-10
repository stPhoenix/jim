import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { BalanceCard } from './BalanceCard';
import {
  DEFAULT_ACCOUNT_OPTIONS,
  DEFAULT_NOTIFICATION_ENTRIES,
  DEFAULT_OVERFLOW_NOTIFICATIONS,
  DEFAULT_PER_ACCOUNT_BALANCE,
  DEFAULT_RUNNING_NOTIFICATION,
} from '@/testing/fixtures';
import { useNotificationsStore, type NotificationEntry } from '@/state/notificationsStore';

const meta: Meta<typeof BalanceCard> = {
  title: 'Widgets / BalanceCard',
  component: BalanceCard,
  parameters: { layout: 'padded' },
  args: {
    mainCurrency: 'EUR',
    accounts: DEFAULT_ACCOUNT_OPTIONS,
    aggregateBalance: 15_975.88,
    aggregateRatePending: false,
    perAccountBalance: DEFAULT_PER_ACCOUNT_BALANCE,
    delta: { absolute: 1_240.16, percent: 8.42 },
  },
  decorators: [
    (Story) => (
      <div style={{ width: 360, height: 380, display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof BalanceCard>;

export const Combined: Story = {
  name: 'card:combined',
  decorators: [withNotifications(DEFAULT_NOTIFICATION_ENTRIES)],
};

export const EmptyNotifications: Story = {
  name: 'card:empty-notifications',
  decorators: [withNotifications([])],
};

export const WithRunningOps: Story = {
  name: 'card:with-running-ops',
  decorators: [withNotifications([DEFAULT_RUNNING_NOTIFICATION, ...DEFAULT_NOTIFICATION_ENTRIES])],
};

export const OverflowScroll: Story = {
  name: 'card:overflow-scroll',
  decorators: [withNotifications(DEFAULT_OVERFLOW_NOTIFICATIONS)],
};

export const Lifecycle: Story = {
  name: 'card:lifecycle',
  decorators: [withLifecycle()],
};

function withNotifications(entries: readonly NotificationEntry[]) {
  return function NotificationsDecorator(Story: React.ComponentType) {
    return (
      <NotificationsSeeder entries={entries}>
        <Story />
      </NotificationsSeeder>
    );
  };
}

function NotificationsSeeder({
  entries,
  children,
}: {
  readonly entries: readonly NotificationEntry[];
  readonly children: React.ReactNode;
}) {
  useEffect(() => {
    useNotificationsStore.setState({ entries });
    return () => useNotificationsStore.setState({ entries: [] });
  }, [entries]);
  return <>{children}</>;
}

function withLifecycle() {
  return function LifecycleDecorator(Story: React.ComponentType) {
    return (
      <LifecycleSeeder>
        <Story />
      </LifecycleSeeder>
    );
  };
}

function LifecycleSeeder({ children }: { readonly children: React.ReactNode }) {
  useEffect(() => {
    const store = useNotificationsStore.getState();
    store.clearAll();
    const id = store.push({
      tone: 'info',
      message: 'Importing CSV…',
      event: 'import.csv',
      running: true,
    });
    const t1 = window.setTimeout(() => {
      useNotificationsStore.getState().push({
        tone: 'info',
        message: 'Switching main currency…',
        event: 'currency.change',
        running: true,
      });
    }, 1500);
    const t2 = window.setTimeout(() => {
      useNotificationsStore
        .getState()
        .markDone(id, { tone: 'success', message: 'Imported 124 rows · 3 new accounts' });
    }, 3000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      useNotificationsStore.setState({ entries: [] });
    };
  }, []);
  return <>{children}</>;
}
