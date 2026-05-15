import { readFile as fsReadFile } from 'node:fs/promises';
import { Notice, Plugin, type WorkspaceLeaf } from 'obsidian';
import { FinanceView } from '@/ui/FinanceView';
import { JimSettingTab } from '@/ui/JimSettingTab';
import type { McpController } from '@/ui/SettingsTabShell';
import { Logger } from '@/logging/logger';
import { VaultFileSink } from '@/adapters/vaultFileSink';
import { notify, notifyStart } from '@/adapters/notify';
import { downloadSampleCsv, type DownloadOutcome } from '@/adapters/sampleCsvDownloader';
import { loadFinanceDb, type FinanceDb } from '@/db';
import { DEFAULT_SAMPLE_PATH, SAMPLE_CSV } from '@/csv';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { CategoriesAdapter } from '@/categories';
import { CATEGORIES_PANEL_HEADER_ID } from '@/ui/widgets/CategoriesPanel';
import {
  DEFAULT_SUGGESTION_SETTINGS,
  DEFAULT_UI_PREFS,
  SUGGESTION_WINDOW_DEFAULT,
  setSuggestionSettingsPersistor,
  setTransferSuggestionsRunner,
  setUiPrefsPersistor,
  suggestionWindowSchema,
  useSuggestionSettingsStore,
  useUiPrefsStore,
  type SuggestionSettingsState,
  type UiPrefsState,
} from '@/state';
import { buildTransferSuggestionsRunner } from '@/runtime/transferSuggestionsRunner';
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
import {
  DEFAULT_MCP_SETTINGS,
  JimMcpServer,
  McpLog,
  McpRuntime,
  createMcpPublic,
  normalizeMcpSettings,
  type McpPublic,
  type McpSettings,
} from '@/mcp';
import { registerVaultInfoTool } from '@/mcp/tools/vaultInfo';
import { registerCategoriesExistingTool } from '@/mcp/tools/categoriesExisting';
import { registerCsvInspectTool } from '@/mcp/tools/csvInspect';
import {
  registerCsvChangeDelimiterTool,
  registerCsvDropColumnsTool,
  registerCsvDropRowsTool,
  registerCsvNormalizeEncodingTool,
  registerCsvRenameHeadersTool,
  registerCsvSetCellsTool,
} from '@/mcp/tools/csvHeal';
import { registerImportCreateWorkdirTool } from '@/mcp/tools/importWorkdir';
import { registerImportWriteMappingTool } from '@/mcp/tools/importMapping';
import { categoriesExistingExec } from '@/mcp/tools/categoriesExisting';
import { registerImportWriteClassificationsTool } from '@/mcp/tools/importClassifications';
import { registerImportDryRunTool, type DryRunDedupIndex } from '@/mcp/tools/importDryRun';
import { registerImportPreviewMappingTool } from '@/mcp/tools/importPreviewMapping';
import { registerImportCommitTool, type FxBackfillStatus } from '@/mcp/tools/importCommit';
import { registerImportGetStateTool } from '@/mcp/tools/importState';
import { registerImportCleanupWorkdirTool } from '@/mcp/tools/importCleanupWorkdir';
import { registerImportCsvPrompt } from '@/mcp/prompts/importCsv';
import { registerImportCsvQuickstartPrompt } from '@/mcp/prompts/skills/importCsv';
import { registerImportGetInstructionsTool } from '@/mcp/tools/importInstructions';
import { registerGetInstructionsTool } from '@/mcp/tools/getInstructions';
import type { ResolvedCsvPath } from '@/mcp/workdir';

const LOG_DIR = '.jim/logs';
const DB_PATH = '.jim/finance/db.sqlite';
const DEFAULT_MAIN_CURRENCY = 'EUR';
const DEFAULT_RETENTION_DAYS = 90;
const RETENTION_STARTUP_DELAY_MS = 5_000;

interface JimSettings {
  mainCurrency: string;
  retentionDays: number;
  chartPalette: CanvasPaletteId;
  mcp: McpSettings;
  ui: UiPrefsState;
  suggestions: SuggestionSettingsState;
}

const DEFAULT_SETTINGS: JimSettings = {
  mainCurrency: DEFAULT_MAIN_CURRENCY,
  retentionDays: DEFAULT_RETENTION_DAYS,
  chartPalette: DEFAULT_CANVAS_PALETTE_ID,
  mcp: { ...DEFAULT_MCP_SETTINGS },
  ui: { ...DEFAULT_UI_PREFS },
  suggestions: { ...DEFAULT_SUGGESTION_SETTINGS },
};

export default class JimPlugin extends Plugin {
  logger!: Logger;
  settings: JimSettings = {
    ...DEFAULT_SETTINGS,
    mcp: { ...DEFAULT_MCP_SETTINGS },
    ui: { ...DEFAULT_UI_PREFS },
    suggestions: { ...DEFAULT_SUGGESTION_SETTINGS },
  };
  mcp!: McpPublic;
  private mcpRuntime!: McpRuntime;
  private mcpServer!: JimMcpServer;
  private financeDbPromise: Promise<FinanceDb> | null = null;
  private fxProvider: FxProvider | null = null;
  private suggestionsRunner: ReturnType<typeof buildTransferSuggestionsRunner> | null = null;
  private suggestionsSettingsUnsub: (() => void) | null = null;

  async onload(): Promise<void> {
    const sink = new VaultFileSink({
      adapter: this.app.vault.adapter,
      dir: LOG_DIR,
    });
    this.logger = new Logger({ sink, minLevel: 'info' });
    this.logger.info('plugin.loaded', { version: this.manifest.version });

    const stored = (await this.loadData()) as Partial<JimSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(stored ?? {}),
      mcp: normalizeMcpSettings((stored as { mcp?: unknown } | null)?.mcp),
      ui: { ...DEFAULT_UI_PREFS, ...((stored as { ui?: Partial<UiPrefsState> } | null)?.ui ?? {}) },
      suggestions: normalizeSuggestionSettings(
        (stored as { suggestions?: Partial<SuggestionSettingsState> } | null)?.suggestions,
      ),
    };
    useUiPrefsStore.getState().hydrate(this.settings.ui);
    setUiPrefsPersistor((next) => {
      this.settings = { ...this.settings, ui: next };
      void this.saveData(this.settings);
    });
    useSuggestionSettingsStore.getState().hydrate(this.settings.suggestions);
    setSuggestionSettingsPersistor((next) => {
      this.settings = { ...this.settings, suggestions: next };
      void this.saveData(this.settings);
    });

    this.suggestionsRunner = buildTransferSuggestionsRunner({
      dbProvider: () => this.getFinanceDb(),
      mainCurrency: () => this.settings.mainCurrency,
      logger: this.logger,
    });
    const runner = this.suggestionsRunner;
    setTransferSuggestionsRunner(() => runner.trigger());
    this.suggestionsSettingsUnsub = useSuggestionSettingsStore.subscribe((state, prev) => {
      if (state.transferSuggestionWindowDays !== prev.transferSuggestionWindowDays) {
        runner.trigger();
      }
    });
    if (!isCanvasPaletteId(this.settings.chartPalette)) {
      this.settings.chartPalette = DEFAULT_CANVAS_PALETTE_ID;
    }

    const mcpLog = new McpLog(this.logger);
    this.mcpServer = new JimMcpServer({
      logger: this.logger,
      serverInfo: { name: this.manifest.id, version: this.manifest.version },
      notice: (message) => new Notice(message),
      mcpLog,
    });
    registerVaultInfoTool(this.mcpServer, {
      mcpLog,
      vaultName: () => this.app.vault.getName(),
      vaultPath: () => this.getVaultBasePath(),
      jimVersion: () => this.manifest.version,
    });
    registerCategoriesExistingTool(this.mcpServer, {
      mcpLog,
      db: async () => new CategoriesAdapter({ db: await this.getFinanceDb() }),
    });
    const vaultFs = this.app.vault
      .adapter as unknown as import('@/adapters/vaultFileSink').FileAdapterLike;
    const readCsv = async (resolved: ResolvedCsvPath): Promise<string> => {
      if (resolved.kind === 'absolute') {
        return await fsReadFile(resolved.abs, 'utf-8');
      }
      return await this.app.vault.adapter.read(resolved.vaultRel);
    };
    const readAbsoluteBinary = async (abs: string): Promise<ArrayBuffer> => {
      const buf = await fsReadFile(abs);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    };
    registerCsvInspectTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
      readText: readCsv,
    });
    const csvHealDeps = { mcpLog, fs: vaultFs };
    registerCsvNormalizeEncodingTool(this.mcpServer, csvHealDeps);
    registerCsvChangeDelimiterTool(this.mcpServer, csvHealDeps);
    registerCsvRenameHeadersTool(this.mcpServer, csvHealDeps);
    registerCsvDropRowsTool(this.mcpServer, csvHealDeps);
    registerCsvDropColumnsTool(this.mcpServer, csvHealDeps);
    registerCsvSetCellsTool(this.mcpServer, csvHealDeps);
    registerImportCreateWorkdirTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
      readAbsoluteBinary,
    });
    registerImportWriteMappingTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
    });
    registerImportWriteClassificationsTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
      categoriesExisting: async () => {
        const db = await this.getFinanceDb();
        const result = await categoriesExistingExec({
          mcpLog,
          db: async () => new CategoriesAdapter({ db }),
        });
        return result.categories;
      },
    });
    registerImportDryRunTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
      categoriesExisting: async () => {
        const db = await this.getFinanceDb();
        const result = await categoriesExistingExec({
          mcpLog,
          db: async () => new CategoriesAdapter({ db }),
        });
        return result.categories;
      },
      buildDedupIndex: () => this.buildDryRunDedupIndex(),
      fxReachable: () => this.probeFxReachability(),
      fxRateExists: (date, currency) => this.fxRateExists(date, currency),
    });
    registerImportPreviewMappingTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
    });
    registerImportCommitTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
      runImport: (text) => this.runImportCanonical(text),
      backfillFx: (pairs) => this.runMcpFxBackfill(pairs),
    });
    registerImportGetStateTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
    });
    registerImportCleanupWorkdirTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
    });
    registerImportCsvPrompt(this.mcpServer);
    registerImportCsvQuickstartPrompt(this.mcpServer);
    registerImportGetInstructionsTool(this.mcpServer, {
      mcpLog,
      fs: vaultFs,
    });
    registerGetInstructionsTool(this.mcpServer, { mcpLog });
    this.mcpRuntime = new McpRuntime({
      initial: this.settings.mcp,
      logger: this.logger,
      lifecycle: this.mcpServer,
      persist: async (next) => {
        this.settings = { ...this.settings, mcp: next };
        await this.saveData(this.settings);
      },
    });
    this.mcp = createMcpPublic(this.mcpRuntime);

    if (this.settings.mcp.enabled) {
      void this.startMcpServerOnLoad();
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
          notify: (message, tone) => {
            new Notice(message);
            const ev = 'ui.notify';
            if (tone === 'error') this.logger.error(ev, { tone, message });
            else this.logger.info(ev, { tone: tone ?? 'info', message });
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
        onManageCategories: () => {
          void this.openCategoriesPanel();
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
        onChangeTransferSuggestionWindowDays: (days) => {
          useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(days);
        },
        getMainCurrency: () => this.settings.mainCurrency,
        getRetentionDays: () => this.settings.retentionDays,
        getChartPalette: () => this.settings.chartPalette,
        getFxProviderName: () => 'Frankfurter (https://api.frankfurter.dev/v1)',
        getDbPath: () => DB_PATH,
        getTransferSuggestionWindowDays: () =>
          useSuggestionSettingsStore.getState().transferSuggestionWindowDays,
        getMcpController: () => this.getMcpController(),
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

    void this.runCategoryStartupGuard();
  }

  private async runCategoryStartupGuard(): Promise<void> {
    try {
      const db = await this.getFinanceDb();
      const adapter = new CategoriesAdapter({ db, logger: this.logger });
      adapter.ensureUncategorized();
    } catch (error) {
      this.logger.error('categories.startup.failed', { error: String(error) });
    }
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
        this.suggestionsRunner?.trigger();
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

  private async runImportCanonical(text: string): Promise<ImportResult> {
    const db = await this.getFinanceDb();
    const accounts = new AccountsAdapter({ db });
    const txns = new TransactionsAdapter({ db });
    const cache = new FxCache({ db });
    const converter = new FxConverter({
      cache,
      provider: this.getFxProvider(),
      logger: this.logger,
    });
    const convertToMain = async (
      amount: number,
      currency: string,
      date: string,
    ): Promise<number | null> => {
      const r = await converter.convert(amount, currency, this.settings.mainCurrency, date);
      return r.kind === 'ok' ? r.amount : null;
    };
    return await runImport({
      text,
      accounts,
      transactions: txns,
      db,
      logger: this.logger,
      convert: convertToMain,
    });
  }

  private async runMcpFxBackfill(
    pairs: ReadonlyArray<{ date: string; currency: string }>,
  ): Promise<FxBackfillStatus> {
    if (pairs.length === 0) return 'ok';
    try {
      const db = await this.getFinanceDb();
      const cache = new FxCache({ db });
      const report = await backfillFxRates(pairs, {
        provider: this.getFxProvider(),
        cache,
        mainCurrency: this.settings.mainCurrency,
        logger: this.logger,
      });
      if (report.failed.length === 0) return 'ok';
      if (report.fetched > 0) return 'partial';
      return 'failed';
    } catch (error) {
      this.logger.error('mcp.commit.fx.failed', { error: String(error) });
      return 'failed';
    }
  }

  private async buildDryRunDedupIndex(): Promise<DryRunDedupIndex> {
    const db = await this.getFinanceDb();
    const accounts = new AccountsAdapter({ db });
    const txns = new TransactionsAdapter({ db });
    const accountIdByName = new Map<string, string>();
    for (const a of accounts.list({ includeArchived: true })) accountIdByName.set(a.name, a.id);
    const txnByHash = new Map<string, string>();
    for (const t of txns.list({ includeDeleted: true })) txnByHash.set(t.id, t.id);
    return { accountIdByName, txnByHash };
  }

  private async probeFxReachability(): Promise<boolean> {
    const provider = this.getFxProvider();
    try {
      const today = new Date().toISOString().slice(0, 10);
      await provider.fetchRangeRates({
        base: this.settings.mainCurrency,
        quotes: ['USD'],
        start: today,
        end: today,
      });
      return true;
    } catch {
      return false;
    }
  }

  private async fxRateExists(date: string, currency: string): Promise<boolean> {
    const main = this.settings.mainCurrency;
    if (currency === main) return true;
    const db = await this.getFinanceDb();
    const cache = new FxCache({ db });
    if (cache.get({ date, base: currency, quote: main }) !== null) return true;
    if (cache.get({ date, base: main, quote: currency }) !== null) return true;
    return false;
  }

  private getVaultBasePath(): string {
    const adapter = this.app.vault.adapter as { getBasePath?: () => string; basePath?: string };
    if (typeof adapter.getBasePath === 'function') return adapter.getBasePath();
    if (typeof adapter.basePath === 'string') return adapter.basePath;
    return this.app.vault.getName();
  }

  private async startMcpServerOnLoad(): Promise<void> {
    const settings = this.settings.mcp;
    const port = settings.port;
    const token = settings.token;
    if (port === null || token === null) return;
    try {
      const result = await this.mcpServer.onEnable({
        requestedPort: port,
        token,
        mode: 'override',
      });
      if (result.kind === 'ok') {
        this.mcpRuntime.markRunning(result.port);
      } else {
        this.mcpRuntime.markError(result.message);
      }
    } catch (error) {
      this.logger.error('mcp.server.start.failed', { error: String(error) });
      this.mcpRuntime.markError(String(error));
    }
  }

  async onunload(): Promise<void> {
    setUiPrefsPersistor(null);
    setSuggestionSettingsPersistor(null);
    setTransferSuggestionsRunner(null);
    this.suggestionsSettingsUnsub?.();
    this.suggestionsSettingsUnsub = null;
    this.suggestionsRunner?.cancel();
    this.suggestionsRunner = null;
    this.logger?.info('plugin.unloaded', {});
    try {
      await this.mcpServer?.stop();
    } catch (error) {
      this.logger?.error('mcp.server.stop.failed', { error: String(error) });
    }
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

  private async openCategoriesPanel(): Promise<void> {
    await this.activateFinanceView();
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_FINANCE)[0];
    const view = leaf?.view;
    if (!(view instanceof FinanceView)) return;
    useUiPrefsStore.getState().setCategoriesPanelCollapsed(false);
    window.setTimeout(() => {
      const el = view.containerEl.querySelector<HTMLElement>(`#${CATEGORIES_PANEL_HEADER_ID}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.focus();
      } else {
        view.focusCategoriesPanel();
      }
    }, 50);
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

  private getMcpController(): McpController {
    const runtime = this.mcpRuntime;
    const logger = this.logger;
    return {
      vaultName: this.app.vault.getName(),
      getSnapshot: () => runtime.getSnapshot(),
      subscribe: (listener) => runtime.subscribe(listener),
      setEnabled: (next) => runtime.setEnabled(next),
      setPort: (port) => runtime.setPort(port),
      regenerateToken: () => runtime.regenerateToken(),
      copy: async (text) => {
        await navigator.clipboard.writeText(text);
      },
      confirmRegenerate: async () =>
        window.confirm('This invalidates existing host configs. Continue?'),
      notify: (message, tone) => {
        new Notice(message);
        const evt = 'mcp.settings.notice';
        if (tone === 'error') logger.error(evt, { tone, message });
        else if (tone === 'success' || tone === 'info') logger.info(evt, { tone, message });
      },
    };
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

function normalizeSuggestionSettings(
  raw: Partial<SuggestionSettingsState> | undefined,
): SuggestionSettingsState {
  const parsed = suggestionWindowSchema.safeParse(raw?.transferSuggestionWindowDays);
  return {
    transferSuggestionWindowDays: parsed.success ? parsed.data : SUGGESTION_WINDOW_DEFAULT,
  };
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
