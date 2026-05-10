import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { fn } from 'storybook/test';
import { DashboardShell } from '@/ui/dashboard/DashboardShell';
import { BalanceWidget } from '@/ui/widgets/BalanceWidget';
import { CashflowWidget } from '@/ui/widgets/CashflowWidget';
import { Pies } from '@/ui/widgets/Pies';
import { TxnTable, type TxnTableRow } from '@/ui/widgets/TxnTable';
import { TransfersSection } from '@/ui/widgets/TransfersSection';
import type { TransferStatus } from '@/transfers/types';
import type { TransferRow } from '@/transfers/transferRows';
import { useFinanceFilterStore, DEFAULT_FILTER_STATE } from '@/state/financeFilterStore';

const ACCOUNTS = [
  { id: 'acct-checking', name: 'Checking' },
  { id: 'acct-savings', name: 'Savings' },
  { id: 'acct-credit', name: 'Credit Card' },
];

const CATEGORIES = [
  'Groceries',
  'Dining',
  'Salary',
  'Rent',
  'Transport',
  'Subscriptions',
  'Refund',
  'Transfer',
];
const CURRENCIES = ['EUR', 'USD'];

const PER_ACCOUNT_BALANCE = new Map<string, { balance: number; ratePending: boolean }>([
  ['acct-checking', { balance: 4_321.5, ratePending: false }],
  ['acct-savings', { balance: 12_500.0, ratePending: false }],
  ['acct-credit', { balance: -845.62, ratePending: true }],
]);

const CASHFLOW_BUCKETS = [
  { month: '2025-12', income: 3_900, expense: 2_300, net: 1_600 },
  { month: '2026-01', income: 4_100, expense: 2_540, net: 1_560 },
  { month: '2026-02', income: 4_050, expense: 2_780, net: 1_270 },
  { month: '2026-03', income: 4_200, expense: 2_410, net: 1_790 },
  { month: '2026-04', income: 4_150, expense: 2_650, net: 1_500 },
  { month: '2026-05', income: 4_300, expense: 2_540, net: 1_760 },
];

const PIE_EXPENSE_VS_INCOME = [
  { name: 'Expense', value: 15_220.45 },
  { name: 'Income', value: 24_700.0 },
];

const PIE_EXPENSE_BY_CATEGORY = [
  { name: 'Rent', value: 6_600.0 },
  { name: 'Groceries', value: 3_120.18 },
  { name: 'Dining', value: 1_840.6 },
  { name: 'Transport', value: 1_205.4 },
  { name: 'Subscriptions', value: 412.4 },
  { name: 'Other', value: 2_041.87 },
];

const PIE_INCOME_BY_CATEGORY = [
  { name: 'Salary', value: 22_800.0 },
  { name: 'Refund', value: 1_300.0 },
  { name: 'Other', value: 600.0 },
];

const TXN_ROWS: TxnTableRow[] = [
  row(
    'txn-001',
    '2026-05-08',
    -42.5,
    'EUR',
    'Carrefour',
    'Groceries',
    'acct-checking',
    'Checking',
    -42.5,
  ),
  row(
    'txn-002',
    '2026-05-07',
    -18.9,
    'EUR',
    'Bistro Lyon',
    'Dining',
    'acct-checking',
    'Checking',
    -18.9,
  ),
  row(
    'txn-003',
    '2026-05-05',
    3_800,
    'EUR',
    'Salary May',
    'Salary',
    'acct-checking',
    'Checking',
    3_800,
  ),
  row(
    'txn-004',
    '2026-05-04',
    -29.99,
    'USD',
    'Cloud backup',
    'Subscriptions',
    'acct-credit',
    'Credit Card',
    null,
    { ratePending: true },
  ),
  row(
    'txn-005',
    '2026-05-03',
    -200,
    'USD',
    'Online order',
    'Shopping',
    'acct-credit',
    'Credit Card',
    null,
    { ratePending: true },
  ),
  row(
    'txn-006',
    '2026-05-02',
    -1_100,
    'EUR',
    'May rent',
    'Rent',
    'acct-checking',
    'Checking',
    -1_100,
  ),
  row(
    'txn-007',
    '2026-04-30',
    -500,
    'EUR',
    'Move to savings',
    'Transfer',
    'acct-checking',
    'Checking',
    -500,
    { transferId: 'tr-paired-1' },
  ),
  row(
    'txn-008',
    '2026-04-30',
    500,
    'EUR',
    'Top-up from checking',
    'Transfer',
    'acct-savings',
    'Savings',
    500,
    { transferId: 'tr-paired-1' },
  ),
  row(
    'txn-009',
    '2026-04-28',
    -250,
    'EUR',
    'Pending transfer',
    'Transfer',
    'acct-checking',
    'Checking',
    -250,
    { transferId: 'tr-orphan-1', transferKind: 'orphan' },
  ),
  row(
    'txn-010',
    '2026-04-25',
    -55.4,
    'EUR',
    'Metro pass',
    'Transport',
    'acct-checking',
    'Checking',
    -55.4,
  ),
  row(
    'txn-011',
    '2026-04-22',
    -300,
    'USD',
    'Currency mismatch leg',
    'Transfer',
    'acct-credit',
    'Credit Card',
    null,
    { transferId: 'tr-invalid-1', transferKind: 'invalid', ratePending: true },
  ),
  row(
    'txn-012',
    '2026-04-22',
    280,
    'EUR',
    'Currency mismatch leg',
    'Transfer',
    'acct-savings',
    'Savings',
    280,
    { transferId: 'tr-invalid-1', transferKind: 'invalid' },
  ),
  row(
    'txn-013',
    '2026-04-20',
    300,
    'EUR',
    'Insurance refund',
    'Refund',
    'acct-checking',
    'Checking',
    300,
  ),
  row(
    'txn-014',
    '2026-04-15',
    -15.2,
    'EUR',
    'Coffee (deleted)',
    'Dining',
    'acct-checking',
    'Checking',
    -15.2,
    { deleted: true },
  ),
];

const TRANSFER_STATUS = new Map<string, TransferStatus['kind']>();
for (const t of TXN_ROWS) {
  if (t.transfer_id === 'tr-paired-1') TRANSFER_STATUS.set(t.id, 'paired');
  if (t.transfer_id === 'tr-orphan-1') TRANSFER_STATUS.set(t.id, 'orphan');
  if (t.transfer_id === 'tr-invalid-1') TRANSFER_STATUS.set(t.id, 'invalid');
}
const RATE_PENDING_IDS = new Set(
  TXN_ROWS.filter((r) => r.amount_in_main === null).map((r) => r.id),
);

const TRANSFER_ROWS: TransferRow[] = [
  {
    transfer_id: 'tr-paired-1',
    status: 'paired',
    date: '2026-04-30',
    from_account_id: 'acct-checking',
    to_account_id: 'acct-savings',
    from_account_name: 'Checking',
    to_account_name: 'Savings',
    original_amount: 500,
    original_currency: 'EUR',
    amount_in_main: 500,
  },
  {
    transfer_id: 'tr-orphan-1',
    status: 'orphan',
    date: '2026-04-28',
    from_account_id: 'acct-checking',
    to_account_id: null,
    from_account_name: 'Checking',
    to_account_name: null,
    original_amount: 250,
    original_currency: 'EUR',
    amount_in_main: 250,
  },
  {
    transfer_id: 'tr-invalid-1',
    status: 'invalid',
    date: '2026-04-22',
    from_account_id: 'acct-credit',
    to_account_id: 'acct-savings',
    from_account_name: 'Credit Card',
    to_account_name: 'Savings',
    original_amount: 300,
    original_currency: 'USD',
    amount_in_main: null,
    invalid_reasons: ['amount-mismatch', 'currency-mismatch'],
  },
];

function row(
  id: string,
  date: string,
  amount: number,
  currency: string,
  description: string,
  category: string,
  account_id: string,
  account_name: string,
  amount_in_main: number | null,
  opts: {
    transferId?: string;
    transferKind?: TransferStatus['kind'];
    ratePending?: boolean;
    deleted?: boolean;
  } = {},
): TxnTableRow {
  void opts.transferKind;
  void opts.ratePending;
  return {
    id,
    date,
    original_amount: amount,
    original_currency: currency,
    description,
    category,
    account_id,
    account_name,
    transaction_id: `bank-${id.slice(-3)}`,
    transfer_id: opts.transferId ?? null,
    deleted_at: opts.deleted ? '2026-05-01T10:00:00Z' : null,
    created_at: `${date}T10:00:00Z`,
    updated_at: `${date}T10:00:00Z`,
    amount_in_main,
  };
}

interface ComposedArgs {
  readonly mode: 'populated' | 'empty' | 'loading' | 'mixed-currency' | 'retention-zero';
  readonly mainCurrency: string;
}

function ComposedDashboard({ mode, mainCurrency }: ComposedArgs) {
  const clearFilters = useFinanceFilterStore((s) => s.clearFilters);
  useEffect(() => {
    clearFilters();
  }, [clearFilters, mode]);

  if (mode === 'loading') {
    return (
      <DashboardShell
        availableAccounts={ACCOUNTS}
        availableCategories={CATEGORIES}
        availableCurrencies={CURRENCIES}
        mainCurrency={mainCurrency}
        visibleTxnCount={0}
        loading
        hasAnyData
        onImportCsv={fn()}
        slots={{
          balanceWidget: (
            <BalanceWidget
              mainCurrency={mainCurrency}
              accounts={[]}
              aggregateBalance={0}
              aggregateRatePending={false}
              perAccountBalance={new Map()}
              delta={null}
              loading
            />
          ),
        }}
      />
    );
  }

  if (mode === 'empty') {
    return (
      <DashboardShell
        availableAccounts={[]}
        availableCategories={[]}
        availableCurrencies={[]}
        mainCurrency={mainCurrency}
        visibleTxnCount={0}
        hasAnyData={false}
        onImportCsv={fn()}
      />
    );
  }

  if (mode === 'retention-zero') {
    return (
      <DashboardShell
        availableAccounts={ACCOUNTS}
        availableCategories={CATEGORIES}
        availableCurrencies={CURRENCIES}
        mainCurrency={mainCurrency}
        visibleTxnCount={0}
        hasAnyData
        onImportCsv={fn()}
      />
    );
  }

  const ratePending = mode === 'mixed-currency';

  return (
    <DashboardShell
      availableAccounts={ACCOUNTS}
      availableCategories={CATEGORIES}
      availableCurrencies={CURRENCIES}
      mainCurrency={mainCurrency}
      visibleTxnCount={TXN_ROWS.length}
      onImportCsv={fn()}
      slots={{
        balanceWidget: (
          <BalanceWidget
            mainCurrency={mainCurrency}
            accounts={ACCOUNTS}
            aggregateBalance={15_975.88}
            aggregateRatePending={ratePending}
            perAccountBalance={PER_ACCOUNT_BALANCE}
            delta={{ absolute: 1_240.16, percent: 8.42 }}
          />
        ),
        cashflowWidget: (
          <CashflowWidget
            mainCurrency={mainCurrency}
            buckets={CASHFLOW_BUCKETS}
            ratePending={ratePending}
          />
        ),
        pies: (
          <Pies
            mainCurrency={mainCurrency}
            expenseVsIncome={PIE_EXPENSE_VS_INCOME}
            expenseByCategory={PIE_EXPENSE_BY_CATEGORY}
            incomeByCategory={PIE_INCOME_BY_CATEGORY}
            ratePending={ratePending}
          />
        ),
        table: (
          <TxnTable
            rows={TXN_ROWS}
            mainCurrency={mainCurrency}
            transferStatus={TRANSFER_STATUS}
            ratePending={RATE_PENDING_IDS}
            onRowClick={fn()}
            onRestore={fn()}
            onRetryFx={fn()}
          />
        ),
        transfersSection: (
          <TransfersSection rows={TRANSFER_ROWS} mainCurrency={mainCurrency} onRowClick={fn()} />
        ),
      }}
    />
  );
}

const meta: Meta<typeof ComposedDashboard> = {
  title: 'Composed / Dashboard',
  component: ComposedDashboard,
  parameters: { layout: 'fullscreen' },
  args: { mode: 'populated', mainCurrency: 'EUR' },
  argTypes: {
    mode: {
      control: 'radio',
      options: ['populated', 'empty', 'loading', 'mixed-currency', 'retention-zero'],
    },
  },
  decorators: [
    (Story) => {
      useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE });
      return <Story />;
    },
  ],
};
export default meta;

type Story = StoryObj<typeof ComposedDashboard>;

export const Populated: Story = {
  name: 'dashboard:populated',
  args: { mode: 'populated' },
};

export const Empty: Story = {
  name: 'dashboard:empty',
  args: { mode: 'empty' },
};

export const Loading: Story = {
  name: 'dashboard:loading',
  args: { mode: 'loading' },
};

export const MixedCurrency: Story = {
  name: 'dashboard:mixed-currency (FX pending)',
  args: { mode: 'mixed-currency' },
};

export const RetentionZero: Story = {
  name: 'dashboard:retention-zero',
  args: { mode: 'retention-zero' },
};
