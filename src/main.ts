import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { FinanceView } from '@/ui/FinanceView';
import { JimSettingTab } from '@/ui/JimSettingTab';
import { Logger } from '@/logging/logger';
import { VaultFileSink } from '@/adapters/vaultFileSink';
import { notify, notifyStart } from '@/adapters/notify';
import { downloadSampleCsv, type DownloadOutcome } from '@/adapters/sampleCsvDownloader';
import { loadFinanceDb, type FinanceDb } from '@/db';
import { DEFAULT_SAMPLE_PATH, SAMPLE_CSV } from '@/csv';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { runImport, type ImportResult } from '@/import';
import { FrankfurterProvider, FxCache, FxConverter, backfillFxRates, type FxProvider } from '@/fx';
import { runRetentionSweep, type SweepResult } from '@/retention';
import { OpeningBalancesAdapter } from '@/openingBalances';
import { AccountMgmtModal } from '@/ui/modals/AccountMgmtModal';
import { FxInspectorModal } from '@/ui/modals/FxInspectorModal';
import { VIEW_TYPE_FINANCE } from '@/types';
import {
  type CanvasPaletteId,
  DEFAULT_CANVAS_PALETTE_ID,
  isCanvasPaletteId,
} from '@/charts/colorPalette';

const LOG_DIR = '.jim/logs';
const DB_PATH = '.jim/finance/db.sqlite';
const DEFAULT_MAIN_CURRENCY = 'EUR';
const DEFAULT_RETENTION_DAYS = 90;
const RETENTION_STARTUP_DELAY_MS = 5_000;

interface JimSettings {
  mainCurrency: string;
  retentionDays: number;
  chartPalette: CanvasPaletteId;
}

const DEFAULT_SETTINGS: JimSettings = {
  mainCurrency: DEFAULT_MAIN_CURRENCY,
  retentionDays: DEFAULT_RETENTION_DAYS,
  chartPalette: DEFAULT_CANVAS_PALETTE_ID,
};

export default class JimPlugin extends Plugin {
  logger!: Logger;
  settings: JimSettings = { ...DEFAULT_SETTINGS };
  private financeDbPromise: Promise<FinanceDb> | null = null;
  private fxProvider: FxProvider | null = null;

  async onload(): Promise<void> {
    const sink = new VaultFileSink({
      adapter: this.app.vault.adapter,
      dir: LOG_DIR,
    });
    this.logger = new Logger({ sink, minLevel: 'info' });
    this.logger.info('plugin.loaded', { version: this.manifest.version });

    const stored = (await this.loadData()) as Partial<JimSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
    if (!isCanvasPaletteId(this.settings.chartPalette)) {
      this.settings.chartPalette = DEFAULT_CANVAS_PALETTE_ID;
    }

    this.registerView(
      VIEW_TYPE_FINANCE,
      (leaf: WorkspaceLeaf) =>
        new FinanceView(leaf, {
          logger: this.logger,
          dbProvider: () => this.getFinanceDb(),
          fxProvider: this.getFxProvider(),
          mainCurrency: this.settings.mainCurrency,
          chartPalette: this.settings.chartPalette,
          onImportCsv: () => {
            void this.runImportCsv();
          },
          onDownloadSample: () => {
            void this.runDownloadSample();
          },
          onChangeMainCurrency: (currency) => {
            void this.changeMainCurrency(currency);
          },
        }),
    );

    this.addRibbonIcon('wallet', 'Jim - Finance Dashboard', () => {
      void this.activateFinanceView();
    });

    this.addCommand({
      id: 'open-finance-view',
      name: 'Jim - Finance Dashboard',
      callback: () => {
        void this.activateFinanceView();
      },
    });

    this.addSettingTab(
      new JimSettingTab(this.app, this, {
        onDownloadSample: () => this.runDownloadSample(),
        onImportCsv: () => this.runImportCsv(),
        onRetentionSweep: () => this.runRetentionSweep(),
        onManageAccounts: () => {
          void this.openAccountMgmt();
        },
        onOpenFxInspector: () => {
          void this.openFxInspector();
        },
        onRefetchFx: () => this.runFxBackfillFromDb(),
        onChangeMainCurrency: (currency) => {
          void this.changeMainCurrency(currency);
        },
        onChangeRetentionDays: (days) => {
          this.settings.retentionDays = days;
          void this.saveData(this.settings);
        },
        onChangeChartPalette: (id) => {
          void this.changeChartPalette(id);
        },
        getMainCurrency: () => this.settings.mainCurrency,
        getRetentionDays: () => this.settings.retentionDays,
        getChartPalette: () => this.settings.chartPalette,
        getFxProviderName: () => 'Frankfurter (https://api.frankfurter.dev/v1)',
        getDbPath: () => DB_PATH,
      }),
    );

    this.addCommand({
      id: 'import-csv',
      name: 'Import CSV',
      callback: () => {
        void this.runImportCsv();
      },
    });

    const retentionTimer = window.setTimeout(() => {
      void this.runRetentionSweep({ surfaceNotice: false });
    }, RETENTION_STARTUP_DELAY_MS);
    this.register(() => window.clearTimeout(retentionTimer));
  }

  async runRetentionSweep(opts: { surfaceNotice?: boolean } = {}): Promise<SweepResult> {
    const surfaceNotice = opts.surfaceNotice ?? true;
    const handle = surfaceNotice
      ? notifyStart('Retention sweep…', { logger: this.logger, event: 'retention' })
      : null;
    try {
      const db = await this.getFinanceDb();
      const txns = new TransactionsAdapter({ db });
      const result = runRetentionSweep({
        db,
        transactions: txns,
        retentionDays: this.settings.retentionDays,
        logger: this.logger,
      });
      handle?.finish('success', `Removed ${result.removed} transactions`);
      return result;
    } catch (error) {
      this.logger.error('retention.failed', { error: String(error) });
      handle?.finish('error', 'Retention sweep failed. Check log.');
      return { removed: 0 };
    }
  }

  private async runImportCsv(): Promise<ImportResult | null> {
    const text = await pickCsvText();
    if (text === null) return null;
    const handle = notifyStart('Importing CSV…', { logger: this.logger, event: 'import.csv' });
    try {
      const db = await this.getFinanceDb();
      const accounts = new AccountsAdapter({ db });
      const txns = new TransactionsAdapter({ db });
      const cache = new FxCache({ db });
      const provider = this.getFxProvider();
      const converter = new FxConverter({ cache, provider, logger: this.logger });
      const convertToMain = async (amount: number, currency: string, date: string) => {
        const r = await converter.convert(amount, currency, this.settings.mainCurrency, date);
        return r.kind === 'ok' ? r.amount : null;
      };
      const result = await runImport({
        text,
        accounts,
        transactions: txns,
        db,
        logger: this.logger,
        convert: convertToMain,
      });
      if (result.ok) {
        const s = result.summary;
        handle.finish(
          'success',
          `Imported ${s.importedRows} rows · ${s.newAccounts} new accounts · ${s.enrichedRows} enriched · ${s.orphanTransfers} orphan transfers`,
        );
        if (s.fxBackfillPairs.length > 0) {
          void this.runFxBackfill(s.fxBackfillPairs);
        }
      } else if (result.stage === 'transfer-gate') {
        const sample = (result.transferErrors ?? [])
          .slice(0, 5)
          .map((e) => `${e.transfer_id}: ${e.reason}`)
          .join('\n');
        handle.finish('error', `Import rejected (transfer validation):\n${sample}`);
      } else {
        const errs = result.rowErrors ?? [];
        const sample = errs
          .slice(0, 5)
          .map((e) => `row ${e.row} · ${e.field}: ${e.reason}`)
          .join('\n');
        handle.finish(
          'error',
          `Import rejected (${result.stage}). First errors:\n${sample}\n${errs.length > 5 ? '…see log for full report' : ''}`,
        );
      }
      return result;
    } catch (error) {
      this.logger.error('import.failed', { error: String(error) });
      handle.finish('error', 'Import failed. Check log for details.');
      throw error;
    }
  }

  private async runDownloadSample(): Promise<DownloadOutcome> {
    try {
      const outcome = await downloadSampleCsv({
        adapter: this.app.vault.adapter,
        content: SAMPLE_CSV,
        path: DEFAULT_SAMPLE_PATH,
        logger: this.logger,
        confirmOverwrite: async (path) => window.confirm(`${path} already exists. Overwrite?`),
      });
      if (outcome.status === 'written') {
        notify(`Sample CSV written to ${outcome.path}`, 'info', { logger: this.logger });
      } else {
        notify(`Sample CSV download cancelled`, 'info', { logger: this.logger });
      }
      return outcome;
    } catch (error) {
      this.logger.error('sample.failed', { error: String(error) });
      notify('Sample CSV download failed. Check log for details.', 'error', {
        logger: this.logger,
      });
      throw error;
    }
  }

  async onunload(): Promise<void> {
    this.logger?.info('plugin.unloaded', {});
    if (this.financeDbPromise) {
      try {
        const db = await this.financeDbPromise;
        await db.close();
      } catch (error) {
        this.logger?.error('plugin.unload.dbClose', { error: String(error) });
      }
    }
    this.app.workspace.detachLeavesOfType(VIEW_TYPE_FINANCE);
  }

  getFinanceDb(): Promise<FinanceDb> {
    if (!this.financeDbPromise) {
      this.financeDbPromise = loadFinanceDb({
        adapter: this.app.vault.adapter,
        path: DB_PATH,
        logger: this.logger,
        sqlJsConfig: {
          locateFile: (file: string) => {
            const dir = this.manifest.dir ?? `.obsidian/plugins/${this.manifest.id}`;
            return this.app.vault.adapter.getResourcePath(`${dir}/${file}`);
          },
        },
      });
    }
    return this.financeDbPromise;
  }

  private async changeMainCurrency(currency: string): Promise<void> {
    if (currency.length !== 3) return;
    if (currency === this.settings.mainCurrency) return;
    const handle = notifyStart(`Switching main currency to ${currency}…`, {
      logger: this.logger,
      event: 'currency.change',
    });
    try {
      this.settings.mainCurrency = currency;
      await this.saveData(this.settings);
      await this.runFxBackfillFromDb();
      const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_FINANCE)[0];
      const view = leaf?.view;
      if (view instanceof FinanceView) view.setMainCurrency(currency);
      handle.finish('success', `Main currency changed to ${currency}.`);
    } catch (error) {
      this.logger.error('currency.change.failed', { error: String(error) });
      handle.finish('error', `Failed to switch main currency to ${currency}. Check log.`);
      throw error;
    }
  }

  private async changeChartPalette(id: CanvasPaletteId): Promise<void> {
    if (!isCanvasPaletteId(id)) return;
    if (id === this.settings.chartPalette) return;
    this.settings.chartPalette = id;
    await this.saveData(this.settings);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_FINANCE)) {
      const view = leaf.view;
      if (view instanceof FinanceView) view.setChartPalette(id);
    }
  }

  private async openAccountMgmt(): Promise<void> {
    const db = await this.getFinanceDb();
    new AccountMgmtModal(this.app, {
      accounts: new AccountsAdapter({ db }),
      openingBalances: new OpeningBalancesAdapter({ db }),
    }).open();
  }

  private async openFxInspector(): Promise<void> {
    const db = await this.getFinanceDb();
    const cache = new FxCache({ db });
    const converter = new FxConverter({
      cache,
      provider: this.getFxProvider(),
      logger: this.logger,
    });
    new FxInspectorModal(this.app, { db, converter }).open();
  }

  private async runFxBackfillFromDb(): Promise<void> {
    const db = await this.getFinanceDb();
    const txns = new TransactionsAdapter({ db });
    const all = txns.list({ includeDeleted: false });
    const seen = new Set<string>();
    const pairs: Array<{ date: string; currency: string }> = [];
    for (const t of all) {
      const key = `${t.date}|${t.original_currency}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push({ date: t.date, currency: t.original_currency });
    }
    await this.runFxBackfill(pairs);
  }

  getFxProvider(): FxProvider {
    if (!this.fxProvider) {
      this.fxProvider = new FrankfurterProvider({ logger: this.logger });
    }
    return this.fxProvider;
  }

  async runFxBackfill(pairs: ReadonlyArray<{ date: string; currency: string }>): Promise<void> {
    if (pairs.length === 0) return;
    const handle = notifyStart(`FX backfill: ${pairs.length} pair(s)…`, {
      logger: this.logger,
      event: 'fx.backfill',
    });
    try {
      const db = await this.getFinanceDb();
      const cache = new FxCache({ db });
      const report = await backfillFxRates(pairs, {
        provider: this.getFxProvider(),
        cache,
        mainCurrency: this.settings.mainCurrency,
        logger: this.logger,
      });
      if (report.failed.length > 0) {
        handle.finish(
          'warn',
          `FX backfill: ${report.fetched} cached, ${report.failed.length} pending — retry from the table.`,
        );
      } else {
        handle.finish('success', `FX backfill: ${report.fetched} rates cached.`);
      }
    } catch (error) {
      this.logger.error('fx.backfill.failed', { error: String(error) });
      handle.finish('error', 'FX backfill failed. Check log.');
    }
  }

  private async activateFinanceView(): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE_FINANCE)[0];
    if (existing) {
      workspace.revealLeaf(existing);
      return;
    }
    const leaf = workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE_FINANCE, active: true });
    workspace.revealLeaf(leaf);
  }
}

function pickCsvText(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => resolve(null);
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.readAsText(file);
    });
    input.click();
  });
}
