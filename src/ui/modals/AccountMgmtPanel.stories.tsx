import type { Meta, StoryObj } from '@storybook/react-vite';
import { AccountMgmtPanel } from './AccountMgmtPanel';
import type { AccountsAdapter } from '@/accounts/accountsAdapter';
import type { OpeningBalancesAdapter } from '@/openingBalances/openingBalancesAdapter';
import type { Account, ListAccountsOptions } from '@/accounts/types';
import type { OpeningBalance, OpeningBalanceInput } from '@/openingBalances/types';

class FakeAccountsAdapter {
  private accounts: Account[] = [
    {
      id: 'acct-checking',
      name: 'Checking',
      color: '#7f6df2',
      primary_currency: 'EUR',
      archived_at: null,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2026-04-01T12:00:00Z',
    },
    {
      id: 'acct-savings',
      name: 'Savings',
      color: '#3aa17e',
      primary_currency: 'EUR',
      archived_at: null,
      created_at: '2025-02-15T00:00:00Z',
      updated_at: '2026-04-01T12:00:00Z',
    },
    {
      id: 'acct-old-usd',
      name: 'Legacy USD',
      color: '#c43d3d',
      primary_currency: 'USD',
      archived_at: '2026-02-10T10:00:00Z',
      created_at: '2024-06-01T00:00:00Z',
      updated_at: '2026-02-10T10:00:00Z',
    },
  ];

  list(opts: ListAccountsOptions = {}): readonly Account[] {
    return opts.includeArchived
      ? this.accounts.slice()
      : this.accounts.filter((a) => a.archived_at === null);
  }

  rename(id: string, name: string): void {
    this.accounts = this.accounts.map((a) => (a.id === id ? { ...a, name } : a));
  }

  setColor(id: string, color: string): void {
    this.accounts = this.accounts.map((a) => (a.id === id ? { ...a, color } : a));
  }

  setPrimaryCurrency(id: string, primary_currency: string): void {
    this.accounts = this.accounts.map((a) => (a.id === id ? { ...a, primary_currency } : a));
  }

  archive(id: string): void {
    const t = new Date().toISOString();
    this.accounts = this.accounts.map((a) => (a.id === id ? { ...a, archived_at: t } : a));
  }

  unarchive(id: string): void {
    this.accounts = this.accounts.map((a) => (a.id === id ? { ...a, archived_at: null } : a));
  }
}

class FakeOpeningBalancesAdapter {
  private entries: OpeningBalance[] = [
    {
      id: 'ob-1',
      account_id: 'acct-checking',
      date: '2025-01-01',
      amount: 1500,
      currency: 'EUR',
      note: 'Year-start balance',
    },
  ];
  private nextId = 2;

  list(accountId: string): readonly OpeningBalance[] {
    return this.entries.filter((e) => e.account_id === accountId);
  }

  add(accountId: string, input: OpeningBalanceInput): OpeningBalance {
    const entry: OpeningBalance = {
      id: `ob-${this.nextId++}`,
      account_id: accountId,
      date: input.date,
      amount: input.amount,
      currency: input.currency,
      note: input.note ?? null,
    };
    this.entries = [...this.entries, entry];
    return entry;
  }

  delete(id: string): void {
    this.entries = this.entries.filter((e) => e.id !== id);
  }
}

const fakeAccounts = new FakeAccountsAdapter() as unknown as AccountsAdapter;
const fakeOb = new FakeOpeningBalancesAdapter() as unknown as OpeningBalancesAdapter;

const meta: Meta<typeof AccountMgmtPanel> = {
  title: 'Modals / AccountMgmtPanel',
  component: AccountMgmtPanel,
  parameters: { layout: 'padded' },
  args: {
    accounts: fakeAccounts,
    openingBalances: fakeOb,
    markDirty: () => undefined,
  },
};
export default meta;

type Story = StoryObj<typeof AccountMgmtPanel>;

export const Few: Story = {
  name: 'accounts:few',
};

export const WithArchived: Story = {
  name: 'accounts:with-archived',
  render: (args) => {
    const adapter = args.accounts;
    return <AccountMgmtPanel {...args} accounts={adapter} />;
  },
};

export const Empty: Story = {
  name: 'accounts:empty',
  args: {
    accounts: {
      list: () => [],
      rename: () => undefined,
      setColor: () => undefined,
      setPrimaryCurrency: () => undefined,
      archive: () => undefined,
      unarchive: () => undefined,
    } as unknown as AccountsAdapter,
  },
};
