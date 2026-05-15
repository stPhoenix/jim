import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { App } from 'obsidian';
import type { FinanceDb } from '@/db/financeDb';
import type { Logger } from '@/logging/logger';
import { AccountsAdapter } from '@/accounts/accountsAdapter';
import { CategoriesAdapter } from '@/categories/categoriesAdapter';
import { OpeningBalancesAdapter } from '@/openingBalances/openingBalancesAdapter';
import { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import { useFinanceFilterStore } from '@/state/financeFilterStore';
import { resolveDateRange } from '@/state/dateRange';
import { useTransferSuggestionsStore } from '@/state/transferSuggestionsStore';
import type { Transaction } from '@/transactions/types';
import type { Account } from '@/accounts/types';
import type { OpeningBalance } from '@/openingBalances/types';
import type { FxProvider } from '@/fx/types';
import { FxCache } from '@/fx/fxCache';
import { FxConverter } from '@/fx/convert';
import {
  computeAggregateBalance,
  computeBalance,
  type BalanceResult,
} from '@/balance/computeBalance';
import { priorPeriodOf, pctChange } from '@/balance/balanceDelta';
import { classifyTransfers, transferStatusByTxnId } from '@/transfers/classifyTransfers';
import {
  expenseByCategory,
  expenseVsIncome,
  incomeByCategory,
  type PieDataInput,
  type PieSlice,
} from '@/charts/pieData';
import { shapeCashflow, type CashflowBucket, type CashflowInput } from '@/charts/cashflowData';
import { type CanvasPaletteId, getChartPalette } from '@/charts/colorPalette';
import { DashboardShell } from '@/ui/dashboard/DashboardShell';
import { BalanceCard } from '@/ui/widgets/BalanceCard';
import { Pies } from '@/ui/widgets/Pies';
import { CashflowWidget } from '@/ui/widgets/CashflowWidget';
import { TxnTable, type TxnTableRow } from '@/ui/widgets/TxnTable';
import { retrySingleRate } from '@/fx/backfill';
import { TxnEditModal } from '@/ui/modals/TxnEditModal';
import type { TxnFormValues } from '@/ui/modals/txnFormSchema';
import { BulkEditModal } from '@/ui/modals/BulkEditModal';
import { classifyBulkSelection } from '@/transactions/bulkEditPreflight';
import { commitBulkEdit } from '@/transactions/bulkEditCommit';
import { linkTransferPair, TransferPairOps } from '@/transfers/transferPairOps';
import { shapeTransferRows, type TransferRow } from '@/transfers/transferRows';
import { TransfersSection } from '@/ui/widgets/TransfersSection';
import { SuggestedTransfersPanel } from '@/ui/widgets/SuggestedTransfersPanel';
import { Notice } from 'obsidian';
import type { CandidatePair } from '@/transfers/suggestions';
import { CategoriesPanel } from '@/ui/widgets/CategoriesPanel';
import { TransferPairPromptModal } from '@/ui/modals/TransferPairPromptModal';
import { TransferPairEditModal } from '@/ui/modals/TransferPairEditModal';
import type { TransferPairEditValues } from '@/ui/modals/TransferPairEditForm';

export interface FinanceViewBodyProps {
  readonly db: FinanceDb;
  readonly mainCurrency: string;
  readonly chartPalette: CanvasPaletteId;
  readonly fxProvider: FxProvider;
  readonly logger: Logger;
  readonly app: App;
  readonly onImportCsv?: () => void;
  readonly onDownloadSample?: () => void;
  readonly onChangeMainCurrency?: (currency: string) => void;
  readonly notify?: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

interface DashboardSnapshot {
  readonly accounts: readonly Account[];
  readonly openingBalances: readonly OpeningBalance[];
  readonly txns: readonly Transaction[];
  readonly aggregate: BalanceResult;
  readonly perAccount: Map<string, BalanceResult>;
  readonly delta: { absolute: number; percent: number | null } | null;
  readonly pieExpenseVsIncome: PieSlice[];
  readonly pieExpenseByCategory: PieSlice[];
  readonly pieIncomeByCategory: PieSlice[];
  readonly pieRatePending: boolean;
  readonly cashflowBuckets: CashflowBucket[];
  readonly cashflowRatePending: boolean;
  readonly tableRows: TxnTableRow[];
  readonly transferStatusMap: ReadonlyMap<string, 'paired' | 'orphan' | 'invalid'>;
  readonly ratePendingIds: ReadonlySet<string>;
  readonly transferRows: TransferRow[];
  readonly transferHalvesById: ReadonlyMap<string, readonly Transaction[]>;
  readonly allCategories: readonly string[];
  readonly allCurrencies: readonly string[];
}

export function FinanceViewBody({
  db,
  mainCurrency,
  chartPalette,
  fxProvider,
  logger,
  app,
  onImportCsv,
  onDownloadSample,
  onChangeMainCurrency,
  notify,
}: FinanceViewBodyProps) {
  const palette = useMemo(() => getChartPalette(chartPalette), [chartPalette]);
  const filters = useFinanceFilterStore(
    useShallow((s) => ({
      dateRange: s.dateRange,
      accounts: s.accounts,
      categories: s.categories,
      currencies: s.currencies,
      includeDeleted: s.includeDeleted,
      direction: s.direction,
    })),
  );

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [tick, setTick] = useState(0);
  const [selectionResetToken, setSelectionResetToken] = useState(0);

  const adapters = useMemo(
    () => ({
      accounts: new AccountsAdapter({ db }),
      txns: new TransactionsAdapter({ db }),
      ob: new OpeningBalancesAdapter({ db }),
      cache: new FxCache({ db }),
      categories: new CategoriesAdapter({ db, logger }),
    }),
    [db, logger],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const today = new Date();
      const range = resolveDateRange(filters.dateRange, today);
      const accountList = adapters.accounts.list({ includeArchived: true });
      const txnList = adapters.txns.list({
        ...(range.from ? { dateFrom: range.from } : {}),
        ...(range.to ? { dateTo: range.to } : {}),
        ...(filters.accounts.length > 0 ? { accountIds: filters.accounts } : {}),
        ...(filters.categories.length > 0 ? { categories: filters.categories } : {}),
        ...(filters.currencies.length > 0 ? { currencies: filters.currencies } : {}),
        includeDeleted: filters.includeDeleted,
        direction: filters.direction,
      });
      const openingBalances = accountList.flatMap((a) => adapters.ob.list(a.id));

      const converter = new FxConverter({ cache: adapters.cache, provider: fxProvider, logger });
      const convert = async (amount: number, currency: string, date: string) => {
        const r = await converter.convert(amount, currency, mainCurrency, date);
        return r.kind === 'ok' ? r.amount : null;
      };
      const nonArchivedIds = new Set(
        accountList.filter((a) => a.archived_at === null).map((a) => a.id),
      );

      const allTxns = adapters.txns.list({ includeDeleted: false });
      const aggregate = await computeAggregateBalance({
        asOf: range.to ?? today.toISOString().slice(0, 10),
        mainCurrency,
        openingBalances,
        txns: allTxns,
        nonArchivedAccountIds: nonArchivedIds,
        convert,
      });

      const perAccount = new Map<string, BalanceResult>();
      for (const acct of accountList) {
        if (acct.archived_at !== null) continue;
        perAccount.set(
          acct.id,
          await computeBalance({
            accountId: acct.id,
            asOf: range.to ?? today.toISOString().slice(0, 10),
            mainCurrency,
            openingBalances,
            txns: allTxns,
            convert,
          }),
        );
      }

      const prior = priorPeriodOf({ from: range.from, to: range.to });
      let delta: DashboardSnapshot['delta'] = null;
      if (range.from && range.to && prior.from && prior.to) {
        const priorBalance = await computeAggregateBalance({
          asOf: prior.to,
          mainCurrency,
          openingBalances,
          txns: allTxns,
          nonArchivedAccountIds: nonArchivedIds,
          convert,
        });
        delta = {
          absolute: aggregate.balance - priorBalance.balance,
          percent: pctChange(priorBalance.balance, aggregate.balance),
        };
      }

      const transferClassified = await classifyTransfers(txnList, convert);
      const transferStatus = transferStatusByTxnId(transferClassified);
      const txnRateCache = new Map<string, number | null>();
      for (const t of txnList) {
        txnRateCache.set(t.id, await convert(t.original_amount, t.original_currency, t.date));
      }
      const pieInput: PieDataInput = {
        txns: txnList,
        transferStatus,
        accountFilterActive: filters.accounts.length > 0,
        convertSync: (t) => txnRateCache.get(t.id) ?? null,
      };
      const expVsInc = expenseVsIncome(pieInput);
      const expByCat = expenseByCategory(pieInput);
      const incByCat = incomeByCategory(pieInput);
      const cashflowInput: CashflowInput = {
        txns: txnList,
        transferStatus,
        accountFilterActive: filters.accounts.length > 0,
        convertSync: (t) => txnRateCache.get(t.id) ?? null,
      };
      const cashflow = shapeCashflow(cashflowInput);

      const accountName = new Map(accountList.map((a) => [a.id, a.name]));
      const ratePendingIds = new Set<string>();
      const tableRows: TxnTableRow[] = txnList.map((t) => {
        const main = txnRateCache.get(t.id) ?? null;
        if (main === null) ratePendingIds.add(t.id);
        return {
          ...t,
          account_name: accountName.get(t.account_id) ?? t.account_id,
          amount_in_main: main,
        };
      });

      const transferRows = shapeTransferRows(transferClassified, accountName, txnRateCache);
      const transferHalvesById = new Map<string, readonly Transaction[]>();
      for (const [tid, status] of transferClassified) {
        transferHalvesById.set(tid, status.halves);
      }

      const allCategories = Array.from(new Set(allTxns.map((t) => t.category))).sort((a, b) =>
        a.localeCompare(b),
      );
      const allCurrencies = Array.from(
        new Set([mainCurrency, ...allTxns.map((t) => t.original_currency)]),
      ).sort((a, b) => a.localeCompare(b));

      if (cancelled) return;
      setSnapshot({
        accounts: accountList,
        openingBalances,
        txns: txnList,
        aggregate,
        perAccount,
        delta,
        pieExpenseVsIncome: expVsInc.slices,
        pieExpenseByCategory: expByCat.slices,
        pieIncomeByCategory: incByCat.slices,
        pieRatePending: expVsInc.ratePending || expByCat.ratePending || incByCat.ratePending,
        cashflowBuckets: cashflow.buckets,
        cashflowRatePending: cashflow.ratePending,
        tableRows,
        transferStatusMap: transferStatus,
        ratePendingIds,
        transferRows,
        transferHalvesById,
        allCategories,
        allCurrencies,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [adapters, filters, mainCurrency, fxProvider, logger, tick]);

  const refresh = () => setTick((n) => n + 1);
  const handleImport = onImportCsv
    ? () => {
        onImportCsv();
        window.setTimeout(refresh, 500);
      }
    : undefined;

  const accountListNonArchived = (snap: DashboardSnapshot) =>
    snap.accounts.filter((a) => a.archived_at === null).map((a) => ({ id: a.id, name: a.name }));

  const openSingleEdit = (row: TxnTableRow) => {
    if (!snapshot) return;
    const initial: TxnFormValues = {
      date: row.date,
      original_amount: row.original_amount,
      original_currency: row.original_currency,
      category: row.category,
      description: row.description,
      account_id: row.account_id,
      transaction_id: row.transaction_id ?? '',
      transfer_id: row.transfer_id ?? '',
    };
    const modal = new TxnEditModal(app, {
      mode: 'edit',
      initial,
      accounts: accountListNonArchived(snapshot),
      categories: adapters.categories.list().map((c) => c.name),
      onSubmit: async (values) => {
        adapters.txns.update(row.id, {
          date: values.date,
          description: values.description,
          category: values.category,
          account_id: values.account_id,
          transaction_id: values.transaction_id || null,
          transfer_id: values.transfer_id || null,
        });
        const affectsSuggestions =
          values.date !== row.date ||
          values.account_id !== row.account_id ||
          (values.transfer_id || null) !== (row.transfer_id ?? null);
        if (affectsSuggestions) {
          useTransferSuggestionsStore.getState().requestRecompute();
        }
        refresh();
      },
      onSoftDelete: async () => {
        if (snapshot.transferStatusMap.get(row.id) === 'paired' && row.transfer_id) {
          if (!window.confirm('This transaction is paired. Soft-delete both halves?')) return;
          new TransferPairOps({ db, transactions: adapters.txns }).softDeletePair(row.transfer_id);
        } else {
          adapters.txns.softDelete(row.id);
        }
        useTransferSuggestionsStore.getState().requestRecompute();
        refresh();
      },
    });
    modal.open();
  };

  const handleTransfersBulkDelete = (rows: readonly TransferRow[]) => {
    if (rows.length === 0) return;
    const ok = window.confirm(
      `Soft-delete ${rows.length} transfer pair(s)? Both halves of each will be soft-deleted.`,
    );
    if (!ok) return;
    const pairOps = new TransferPairOps({ db, transactions: adapters.txns });
    for (const row of rows) {
      pairOps.softDeletePair(row.transfer_id);
    }
    useTransferSuggestionsStore.getState().requestRecompute();
    refresh();
  };

  const handleBulkEdit = (rows: readonly TxnTableRow[]) => {
    if (!snapshot || rows.length === 0) return;
    const ids = rows.map((r) => r.id);
    const txnsById = new Map(snapshot.txns.map((t) => [t.id, t]));
    const pairedCount = ids.filter((id) => snapshot.transferStatusMap.get(id) === 'paired').length;
    const initialClassification = classifyBulkSelection(ids, txnsById, snapshot.transferStatusMap, {
      account: true,
      type: true,
    });
    const pairedConflictsByField = {
      account: initialClassification.pairedConflicts.some((c) => c.reasons.includes('account')),
      type: initialClassification.pairedConflicts.some((c) => c.reasons.includes('type')),
    };
    const categories = adapters.categories.list().map((c) => c.name);
    const accounts = accountListNonArchived(snapshot);
    const modal = new BulkEditModal(app, {
      initial: { count: ids.length, pairedCount },
      categories,
      accounts,
      pairedConflictsByField,
      onSubmit: async (values, resolution) => {
        try {
          commitBulkEdit({
            db,
            txns: adapters.txns,
            txnsById,
            transferStatusMap: snapshot.transferStatusMap,
            transferHalvesById: snapshot.transferHalvesById,
            ids,
            values,
            resolution,
            logger,
            notify,
          });
          setSelectionResetToken((n) => n + 1);
          useTransferSuggestionsStore.getState().requestRecompute();
          refresh();
        } catch (err) {
          notify?.(
            `Bulk edit failed: ${err instanceof Error ? err.message : 'unknown error'}`,
            'error',
          );
          throw err;
        }
      },
    });
    modal.open();
  };

  const handleBulkDelete = (rows: readonly TxnTableRow[]) => {
    if (!snapshot) return;
    const pairOps = new TransferPairOps({ db, transactions: adapters.txns });
    const seenTransferIds = new Set<string>();
    const singles: TxnTableRow[] = [];
    for (const row of rows) {
      const status = snapshot.transferStatusMap.get(row.id);
      if (status === 'paired' && row.transfer_id) {
        if (seenTransferIds.has(row.transfer_id)) continue;
        seenTransferIds.add(row.transfer_id);
        const ok = window.confirm(
          `Transaction "${row.description}" is part of a transfer pair. Soft-delete both halves?`,
        );
        if (ok) {
          pairOps.softDeletePair(row.transfer_id);
        }
      } else {
        singles.push(row);
      }
    }
    for (const row of singles) {
      adapters.txns.softDelete(row.id);
    }
    useTransferSuggestionsStore.getState().requestRecompute();
    refresh();
  };

  const handleLinkSuggestedPair = (pair: CandidatePair) => {
    if (!snapshot) return;
    const accountNameById = new Map(snapshot.accounts.map((a) => [a.id, a.name]));
    try {
      linkTransferPair(pair.outflow, pair.inflow, {
        db,
        transactions: adapters.txns,
        notify: (message) => new Notice(message),
        accountName: (id) => accountNameById.get(id) ?? id,
        onLinked: (info) => {
          useTransferSuggestionsStore.getState().forgetPair(info.pairKey);
          useTransferSuggestionsStore.getState().requestRecompute();
        },
      });
      refresh();
    } catch (error) {
      notify?.(`Link failed: ${error instanceof Error ? error.message : 'unknown error'}`, 'error');
      logger.error('suggestions.link.failed', { error: String(error) });
    }
  };

  const openPairFlow = (transferId: string, originatingTxnId: string | null) => {
    if (!snapshot) return;
    const halves = snapshot.transferHalvesById.get(transferId);
    if (!halves || halves.length !== 2) return;
    const accountNameById = new Map(snapshot.accounts.map((a) => [a.id, a.name]));
    new TransferPairPromptModal(app, {
      transferId,
      onChoose: async (choice) => {
        if (choice === 'cancel') return;
        if (choice === 'unlink-and-edit') {
          new TransferPairOps({ db, transactions: adapters.txns }).unlinkPair(transferId);
          useTransferSuggestionsStore.getState().requestRecompute();
          refresh();
          if (originatingTxnId) {
            const updatedRow = snapshot.tableRows.find((r) => r.id === originatingTxnId);
            if (updatedRow) openSingleEdit({ ...updatedRow, transfer_id: null });
          }
          return;
        }
        // edit-pair
        new TransferPairEditModal(app, {
          halves: halves as readonly [Transaction, Transaction],
          accountNameById,
          onSave: async (values) => {
            applyTxnPairEdit(db, adapters.txns, halves, values);
            useTransferSuggestionsStore.getState().requestRecompute();
            refresh();
          },
        }).open();
      },
    }).open();
  };

  const meta = useMemo(() => {
    if (!snapshot) {
      return { accounts: [], categories: [], currencies: [] };
    }
    const accounts = snapshot.accounts
      .filter((a) => a.archived_at === null)
      .map((a) => ({ id: a.id, name: a.name }));
    return {
      accounts,
      categories: snapshot.allCategories,
      currencies: snapshot.allCurrencies,
    };
  }, [snapshot]);

  const balanceSlot = snapshot ? (
    <BalanceCard
      mainCurrency={mainCurrency}
      accounts={meta.accounts}
      aggregateBalance={snapshot.aggregate.balance}
      aggregateRatePending={snapshot.aggregate.ratePending}
      perAccountBalance={snapshot.perAccount}
      delta={snapshot.delta}
    />
  ) : (
    <BalanceCard
      mainCurrency={mainCurrency}
      accounts={[]}
      aggregateBalance={0}
      aggregateRatePending={false}
      perAccountBalance={new Map()}
      delta={null}
      loading
    />
  );

  const hasAnyData = (snapshot?.accounts.length ?? 0) > 0 || (snapshot?.txns.length ?? 0) > 0;

  return (
    <DashboardShell
      availableAccounts={meta.accounts}
      availableCategories={meta.categories}
      availableCurrencies={meta.currencies}
      mainCurrency={mainCurrency}
      visibleTxnCount={snapshot?.txns.length ?? 0}
      loading={snapshot === null}
      hasAnyData={hasAnyData}
      onImportCsv={handleImport}
      onDownloadSample={onDownloadSample}
      onChangeMainCurrency={onChangeMainCurrency}
      slots={{
        categoriesPanel: (
          <CategoriesPanel adapter={adapters.categories} onChange={refresh} notify={notify} />
        ),
        balanceWidget: balanceSlot,
        cashflowWidget: snapshot ? (
          <CashflowWidget
            mainCurrency={mainCurrency}
            palette={palette}
            buckets={snapshot.cashflowBuckets}
            ratePending={snapshot.cashflowRatePending}
          />
        ) : undefined,
        pies: snapshot ? (
          <Pies
            mainCurrency={mainCurrency}
            palette={palette}
            expenseVsIncome={snapshot.pieExpenseVsIncome}
            expenseByCategory={snapshot.pieExpenseByCategory}
            incomeByCategory={snapshot.pieIncomeByCategory}
            ratePending={snapshot.pieRatePending}
          />
        ) : undefined,
        table: snapshot ? (
          <TxnTable
            rows={snapshot.tableRows}
            mainCurrency={mainCurrency}
            transferStatus={snapshot.transferStatusMap}
            ratePending={snapshot.ratePendingIds}
            onRowClick={(row) => {
              const isPaired =
                snapshot.transferStatusMap.get(row.id) === 'paired' && row.transfer_id !== null;
              if (isPaired && row.transfer_id) {
                openPairFlow(row.transfer_id, row.id);
                return;
              }
              openSingleEdit(row);
            }}
            onRestore={(row) => {
              adapters.txns.restore(row.id);
              useTransferSuggestionsStore.getState().requestRecompute();
              refresh();
            }}
            onRetryFx={async (row) => {
              await retrySingleRate({
                provider: fxProvider,
                cache: adapters.cache,
                base: row.original_currency,
                quote: mainCurrency,
                date: row.date,
                logger,
              });
              refresh();
            }}
            onBulkDelete={handleBulkDelete}
            onBulkEdit={handleBulkEdit}
            selectionResetToken={selectionResetToken}
          />
        ) : undefined,
        transfersSection: snapshot ? (
          <TransfersSection
            rows={snapshot.transferRows}
            mainCurrency={mainCurrency}
            onRowClick={(row) => openPairFlow(row.transfer_id, null)}
            onBulkDelete={handleTransfersBulkDelete}
            suggestedTransfersSlot={
              <SuggestedTransfersPanel
                mainCurrency={mainCurrency}
                onLink={(pair) => handleLinkSuggestedPair(pair)}
              />
            }
          />
        ) : undefined,
      }}
    />
  );
}

function applyTxnPairEdit(
  db: FinanceDb,
  txns: TransactionsAdapter,
  halves: readonly Transaction[],
  values: TransferPairEditValues,
): void {
  db.transaction(() => {
    const now = new Date().toISOString();
    for (const half of halves) {
      const sign = half.original_amount < 0 ? -1 : 1;
      txns.update(half.id, {
        date: values.date,
        description: values.description,
        category: values.category,
      });
      db.run('UPDATE transactions SET original_amount = ?, updated_at = ? WHERE id = ?', [
        sign * Math.abs(values.amount),
        now,
        half.id,
      ]);
    }
  });
}
