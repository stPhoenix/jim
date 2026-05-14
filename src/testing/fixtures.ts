import type { Account } from '@/accounts/types';
import type { CashflowBucket } from '@/charts/cashflowData';
import type { PieSlice } from '@/charts/pieData';
import type { Transaction } from '@/transactions/types';
import type { TransferRow } from '@/transfers/transferRows';
import type { TransferStatus } from '@/transfers/types';
import type { TxnTableRow } from '@/ui/widgets/TxnTable';
import type { NotificationEntry } from '@/state/notificationsStore';

const NOW = '2026-05-10T00:00:00.000Z';

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export function createAccount(
  id: string,
  name: string,
  overrides?: Partial<Pick<Account, 'color' | 'primary_currency' | 'archived_at'>>,
): Account {
  return {
    id,
    name,
    color: overrides?.color ?? null,
    primary_currency: overrides?.primary_currency ?? 'EUR',
    archived_at: overrides?.archived_at ?? null,
    created_at: NOW,
    updated_at: NOW,
  };
}

export const ACCT_CHECKING = createAccount('acct-checking', 'Checking', { color: '#7f6df2' });
export const ACCT_SAVINGS = createAccount('acct-savings', 'Savings', { color: '#3aa17e' });
export const ACCT_CREDIT = createAccount('acct-credit', 'Credit Card', { color: '#c43d3d' });

export const DEFAULT_ACCOUNTS: readonly Account[] = [ACCT_CHECKING, ACCT_SAVINGS, ACCT_CREDIT];

export const DEFAULT_ACCOUNT_OPTIONS: ReadonlyArray<{ id: string; name: string }> =
  DEFAULT_ACCOUNTS.filter((a) => a.archived_at === null).map((a) => ({ id: a.id, name: a.name }));

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export function createTransaction(
  id: string,
  date: string,
  originalAmount: number,
  originalCurrency: string,
  description: string,
  category: string,
  accountId: string,
  overrides?: Partial<Pick<Transaction, 'transaction_id' | 'transfer_id' | 'deleted_at'>>,
): Transaction {
  return {
    id,
    date,
    original_amount: originalAmount,
    original_currency: originalCurrency,
    description,
    category,
    account_id: accountId,
    transaction_id: overrides?.transaction_id ?? null,
    transfer_id: overrides?.transfer_id ?? null,
    deleted_at: overrides?.deleted_at ?? null,
    created_at: NOW,
    updated_at: NOW,
  };
}

// ---------------------------------------------------------------------------
// TxnTableRow
// ---------------------------------------------------------------------------

export interface CreateTxnTableRowOpts {
  readonly transferId?: string;
  readonly transactionId?: string;
  readonly deleted?: boolean;
}

export function createTxnTableRow(
  id: string,
  date: string,
  amount: number,
  currency: string,
  description: string,
  category: string,
  accountId: string,
  accountName: string,
  amountInMain: number | null,
  opts?: CreateTxnTableRowOpts,
): TxnTableRow {
  return {
    id,
    date,
    original_amount: amount,
    original_currency: currency,
    description,
    category,
    account_id: accountId,
    account_name: accountName,
    amount_in_main: amountInMain,
    transaction_id: opts?.transactionId ?? null,
    transfer_id: opts?.transferId ?? null,
    deleted_at: opts?.deleted ? NOW : null,
    created_at: NOW,
    updated_at: NOW,
  };
}

// ---------------------------------------------------------------------------
// Categories & Currencies
// ---------------------------------------------------------------------------

export const DEFAULT_CATEGORIES: readonly string[] = [
  'Groceries',
  'Dining',
  'Salary',
  'Rent',
  'Transport',
  'Subscriptions',
  'Refund',
  'Transfer',
  'Other',
];

export const DEFAULT_CURRENCIES: readonly string[] = ['EUR', 'USD'];

// ---------------------------------------------------------------------------
// Cashflow
// ---------------------------------------------------------------------------

export function createCashflowBuckets(
  count: number,
  startYear: number,
  startMonth: number,
): CashflowBucket[] {
  const buckets: CashflowBucket[] = [];
  for (let i = 0; i < count; i++) {
    const m = startMonth + i;
    const y = startYear + Math.floor((m - 1) / 12);
    const month = ((m - 1) % 12) + 1;
    const income = 4000 + Math.round(Math.random() * 500); // NOSONAR — non-shipped Storybook fixture variance
    const expense = 2300 + Math.round(Math.random() * 600); // NOSONAR — non-shipped Storybook fixture variance
    buckets.push({
      month: `${y}-${String(month).padStart(2, '0')}`,
      income,
      expense,
      net: income - expense,
    });
  }
  return buckets;
}

export const DEFAULT_CASHFLOW_BUCKETS: CashflowBucket[] = [
  { month: '2025-12', income: 3_900, expense: 2_300, net: 1_600 },
  { month: '2026-01', income: 4_100, expense: 2_540, net: 1_560 },
  { month: '2026-02', income: 4_050, expense: 2_780, net: 1_270 },
  { month: '2026-03', income: 4_200, expense: 2_410, net: 1_790 },
  { month: '2026-04', income: 4_150, expense: 2_650, net: 1_500 },
  { month: '2026-05', income: 4_300, expense: 2_540, net: 1_760 },
];

// ---------------------------------------------------------------------------
// Pie slices
// ---------------------------------------------------------------------------

export const DEFAULT_PIE_EXPENSE_VS_INCOME: PieSlice[] = [
  { name: 'Expense', value: 15_220.45 },
  { name: 'Income', value: 24_700.0 },
];

export const DEFAULT_PIE_EXPENSE_BY_CATEGORY: PieSlice[] = [
  { name: 'Rent', value: 6_600.0 },
  { name: 'Groceries', value: 3_120.18 },
  { name: 'Dining', value: 1_840.6 },
  { name: 'Transport', value: 1_205.4 },
  { name: 'Subscriptions', value: 412.4 },
  { name: 'Other', value: 2_041.87 },
];

export const DEFAULT_PIE_INCOME_BY_CATEGORY: PieSlice[] = [
  { name: 'Salary', value: 22_800.0 },
  { name: 'Refund', value: 1_300.0 },
  { name: 'Other', value: 600.0 },
];

// ---------------------------------------------------------------------------
// Transfer rows
// ---------------------------------------------------------------------------

export function createTransferRow(
  transferId: string,
  status: TransferStatus['kind'],
  overrides?: Partial<Omit<TransferRow, 'transfer_id' | 'status'>>,
): TransferRow {
  return {
    transfer_id: transferId,
    status,
    date: overrides?.date ?? '2026-05-01',
    description: overrides?.description ?? `Transfer ${transferId}`,
    from_account_id: overrides?.from_account_id ?? 'acct-checking',
    to_account_id: overrides?.to_account_id ?? 'acct-savings',
    from_account_name: overrides?.from_account_name ?? 'Checking',
    to_account_name: overrides?.to_account_name ?? 'Savings',
    original_amount: overrides?.original_amount ?? 1000,
    original_currency: overrides?.original_currency ?? 'EUR',
    amount_in_main: overrides?.amount_in_main ?? 1000,
    deleted: overrides?.deleted ?? false,
    ...(overrides?.invalid_reasons !== undefined
      ? { invalid_reasons: overrides.invalid_reasons }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// Per-account balance
// ---------------------------------------------------------------------------

export const DEFAULT_PER_ACCOUNT_BALANCE = new Map<
  string,
  { balance: number; ratePending: boolean }
>([
  ['acct-checking', { balance: 4_321.5, ratePending: false }],
  ['acct-savings', { balance: 12_500.0, ratePending: false }],
  ['acct-credit', { balance: -845.62, ratePending: true }],
]);

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

const NOTIF_BASE = Date.parse('2026-05-10T12:00:00.000Z');

function notif(
  id: string,
  tone: NotificationEntry['tone'],
  message: string,
  event: string,
  running: boolean,
  ageSeconds: number,
): NotificationEntry {
  const t = NOTIF_BASE - ageSeconds * 1000;
  return { id, tone, message, event, running, createdAt: t, updatedAt: t };
}

export const DEFAULT_RUNNING_NOTIFICATION: NotificationEntry = notif(
  'n-import-running',
  'info',
  'Importing CSV…',
  'import.csv',
  true,
  3,
);

export const DEFAULT_NOTIFICATION_ENTRIES: readonly NotificationEntry[] = [
  notif('n-1', 'info', 'Switching main currency…', 'currency.change', true, 2),
  notif('n-2', 'success', 'Imported 124 rows · 3 new accounts', 'import.csv', false, 30),
  notif(
    'n-3',
    'warn',
    'FX backfill: 18 cached, 2 pending — retry from the table',
    'fx.backfill',
    false,
    90,
  ),
  notif('n-4', 'error', 'Retention sweep failed. Check log.', 'retention', false, 600),
  notif('n-5', 'info', 'Removed 4 transactions', 'retention', false, 1800),
];

export const DEFAULT_OVERFLOW_NOTIFICATIONS: readonly NotificationEntry[] = Array.from(
  { length: 60 },
  (_, i) => {
    const tones: NotificationEntry['tone'][] = ['info', 'success', 'warn', 'error'];
    const tone = tones[i % tones.length]!;
    return notif(
      `n-overflow-${i}`,
      tone,
      `Event #${i + 1} — sample message`,
      `bulk.${i}`,
      false,
      i * 5,
    );
  },
);
