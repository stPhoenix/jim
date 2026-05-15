import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect } from 'react';
import { fn } from 'storybook/test';
import { DashboardShell } from '@/ui/dashboard/DashboardShell';
import { BalanceCard } from '@/ui/widgets/BalanceCard';
import { CashflowWidget } from '@/ui/widgets/CashflowWidget';
import { Pies } from '@/ui/widgets/Pies';
import { TxnTable, type TxnTableRow } from '@/ui/widgets/TxnTable';
import { TransfersSection } from '@/ui/widgets/TransfersSection';
import type { TransferStatus } from '@/transfers/types';
import type { TransferRow } from '@/transfers/transferRows';
import { useFinanceFilterStore, DEFAULT_FILTER_STATE } from '@/state/financeFilterStore';
import { useNotificationsStore } from '@/state/notificationsStore';
import {
  CANVAS_PALETTE_IDS,
  DEFAULT_CANVAS_PALETTE_ID,
  getChartPalette,
  type CanvasPaletteId,
} from '@/charts/colorPalette';
import {
  DEFAULT_ACCOUNT_OPTIONS,
  DEFAULT_CATEGORIES,
  DEFAULT_CURRENCIES,
  DEFAULT_PER_ACCOUNT_BALANCE,
  DEFAULT_CASHFLOW_BUCKETS,
  DEFAULT_PIE_EXPENSE_VS_INCOME,
  DEFAULT_PIE_EXPENSE_BY_CATEGORY,
  DEFAULT_PIE_INCOME_BY_CATEGORY,
  DEFAULT_NOTIFICATION_ENTRIES,
  createTxnTableRow,
  createTransferRow,
} from '@/testing/fixtures';

const TXN_ROWS: TxnTableRow[] = [
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
    'txn-004',
    '2026-05-04',
    -29.99,
    'USD',
    'Cloud backup',
    'Subscriptions',
    'acct-credit',
    'Credit Card',
    null,
  ),
  createTxnTableRow(
    'txn-005',
    '2026-05-03',
    -200,
    'USD',
    'Online order',
    'Shopping',
    'acct-credit',
    'Credit Card',
    null,
  ),
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTxnTableRow(
    'txn-009',
    '2026-04-28',
    -250,
    'EUR',
    'Pending transfer',
    'Transfer',
    'acct-checking',
    'Checking',
    -250,
    { transferId: 'tr-orphan-1' },
  ),
  createTxnTableRow(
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
  createTxnTableRow(
    'txn-011',
    '2026-04-22',
    -300,
    'USD',
    'Currency mismatch leg',
    'Transfer',
    'acct-credit',
    'Credit Card',
    null,
    { transferId: 'tr-invalid-1' },
  ),
  createTxnTableRow(
    'txn-012',
    '2026-04-22',
    280,
    'EUR',
    'Currency mismatch leg',
    'Transfer',
    'acct-savings',
    'Savings',
    280,
    { transferId: 'tr-invalid-1' },
  ),
  createTxnTableRow(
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
  createTxnTableRow(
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
  createTransferRow('tr-paired-1', 'paired', {
    date: '2026-04-30',
    original_amount: 500,
    amount_in_main: 500,
  }),
  createTransferRow('tr-orphan-1', 'orphan', {
    date: '2026-04-28',
    to_account_id: null,
    to_account_name: null,
    original_amount: 250,
    amount_in_main: 250,
  }),
  createTransferRow('tr-invalid-1', 'invalid', {
    date: '2026-04-22',
    from_account_id: 'acct-credit',
    from_account_name: 'Credit Card',
    to_account_name: 'Savings',
    original_amount: 300,
    original_currency: 'USD',
    amount_in_main: null,
    invalid_reasons: ['amount-mismatch', 'currency-mismatch'],
  }),
];

interface ComposedArgs {
  readonly mode:
    | 'populated'
    | 'populated-with-selection'
    | 'empty'
    | 'loading'
    | 'mixed-currency'
    | 'retention-zero';
  readonly mainCurrency: string;
  readonly paletteId: CanvasPaletteId;
}

const PRESELECTED_TXN_IDS: ReadonlySet<string> = new Set(['txn-001', 'txn-002']);

function ComposedDashboard({ mode, mainCurrency, paletteId }: ComposedArgs) {
  const palette = getChartPalette(paletteId);
  const clearFilters = useFinanceFilterStore((s) => s.clearFilters);
  useEffect(() => {
    clearFilters();
  }, [clearFilters, mode]);
  useEffect(() => {
    if (mode === 'populated' || mode === 'mixed-currency') {
      useNotificationsStore.setState({ entries: DEFAULT_NOTIFICATION_ENTRIES });
    } else {
      useNotificationsStore.setState({ entries: [] });
    }
    return () => useNotificationsStore.setState({ entries: [] });
  }, [mode]);

  if (mode === 'loading') {
    return (
      <DashboardShell
        availableAccounts={DEFAULT_ACCOUNT_OPTIONS}
        availableCategories={DEFAULT_CATEGORIES}
        availableCurrencies={DEFAULT_CURRENCIES}
        mainCurrency={mainCurrency}
        visibleTxnCount={0}
        loading
        hasAnyData
        onImportCsv={fn()}
        onDownloadSample={fn()}
        slots={{
          balanceWidget: (
            <BalanceCard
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
        onDownloadSample={fn()}
      />
    );
  }

  const preselect = mode === 'populated-with-selection';

  if (mode === 'retention-zero') {
    return (
      <DashboardShell
        availableAccounts={DEFAULT_ACCOUNT_OPTIONS}
        availableCategories={DEFAULT_CATEGORIES}
        availableCurrencies={DEFAULT_CURRENCIES}
        mainCurrency={mainCurrency}
        visibleTxnCount={0}
        hasAnyData
        onImportCsv={fn()}
        onDownloadSample={fn()}
      />
    );
  }

  const ratePending = mode === 'mixed-currency';

  return (
    <DashboardShell
      availableAccounts={DEFAULT_ACCOUNT_OPTIONS}
      availableCategories={DEFAULT_CATEGORIES}
      availableCurrencies={DEFAULT_CURRENCIES}
      mainCurrency={mainCurrency}
      visibleTxnCount={TXN_ROWS.length}
      onImportCsv={fn()}
      onDownloadSample={fn()}
      slots={{
        balanceWidget: (
          <BalanceCard
            mainCurrency={mainCurrency}
            accounts={DEFAULT_ACCOUNT_OPTIONS}
            aggregateBalance={15_975.88}
            aggregateRatePending={ratePending}
            perAccountBalance={DEFAULT_PER_ACCOUNT_BALANCE}
            delta={{ absolute: 1_240.16, percent: 8.42 }}
          />
        ),
        cashflowWidget: (
          <CashflowWidget
            mainCurrency={mainCurrency}
            palette={palette}
            buckets={DEFAULT_CASHFLOW_BUCKETS}
            ratePending={ratePending}
          />
        ),
        pies: (
          <Pies
            mainCurrency={mainCurrency}
            palette={palette}
            expenseVsIncome={DEFAULT_PIE_EXPENSE_VS_INCOME}
            expenseByCategory={DEFAULT_PIE_EXPENSE_BY_CATEGORY}
            incomeByCategory={DEFAULT_PIE_INCOME_BY_CATEGORY}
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
            onBulkEdit={fn()}
            onBulkDelete={fn()}
            {...(preselect ? { initialSelected: PRESELECTED_TXN_IDS } : {})}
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
  args: { mode: 'populated', mainCurrency: 'EUR', paletteId: DEFAULT_CANVAS_PALETTE_ID },
  argTypes: {
    mode: {
      control: 'radio',
      options: [
        'populated',
        'populated-with-selection',
        'empty',
        'loading',
        'mixed-currency',
        'retention-zero',
      ],
    },
    paletteId: {
      control: 'select',
      options: CANVAS_PALETTE_IDS,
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

export const PopulatedWithSelection: Story = {
  name: 'dashboard:populated-with-selection',
  args: { mode: 'populated-with-selection' },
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
