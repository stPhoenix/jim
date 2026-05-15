import { type App, PluginSettingTab, type Plugin } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import { SettingsTabShell, type McpController } from '@/ui/SettingsTabShell';
import type { DownloadOutcome } from '@/adapters/sampleCsvDownloader';
import type { CanvasPaletteId } from '@/charts/colorPalette';

export interface JimSettingTabHandlers {
  onDownloadSample: () => Promise<DownloadOutcome>;
  onImportCsv: () => Promise<unknown>;
  onRetentionSweep: () => Promise<unknown>;
  onManageAccounts: () => void;
  onManageCategories: () => void;
  onOpenFxInspector?: () => void;
  onRefetchFx?: () => Promise<unknown>;
  onChangeMainCurrency?: (currency: string) => void;
  onChangeRetentionDays?: (days: number) => void;
  onChangeChartPalette?: (id: CanvasPaletteId) => void;
  onChangeTransferSuggestionWindowDays?: (days: number) => void;
  getMainCurrency: () => string;
  getRetentionDays: () => number;
  getChartPalette: () => CanvasPaletteId;
  getFxProviderName: () => string;
  getDbPath: () => string;
  getTransferSuggestionWindowDays: () => number;
  getMcpController?: () => McpController | undefined;
}

export class JimSettingTab extends PluginSettingTab {
  private root: Root | null = null;

  constructor(
    app: App,
    plugin: Plugin,
    private readonly handlers: JimSettingTabHandlers,
  ) {
    super(app, plugin);
  }

  display(): void {
    this.containerEl.empty();
    this.containerEl.addClass(PLUGIN_ROOT_CLASS);
    this.containerEl.addClass('jim-settings-root');
    this.root = createRoot(this.containerEl);
    this.root.render(
      createElement(SettingsTabShell, {
        onDownloadSample: this.handlers.onDownloadSample,
        onImportCsv: this.handlers.onImportCsv,
        onRetentionSweep: this.handlers.onRetentionSweep,
        onManageAccounts: this.handlers.onManageAccounts,
        onManageCategories: this.handlers.onManageCategories,
        onOpenFxInspector: this.handlers.onOpenFxInspector,
        onRefetchFx: this.handlers.onRefetchFx,
        mainCurrency: this.handlers.getMainCurrency(),
        retentionDays: this.handlers.getRetentionDays(),
        chartPalette: this.handlers.getChartPalette(),
        fxProviderName: this.handlers.getFxProviderName(),
        dbPath: this.handlers.getDbPath(),
        transferSuggestionWindowDays: this.handlers.getTransferSuggestionWindowDays(),
        onChangeMainCurrency: this.handlers.onChangeMainCurrency,
        onChangeRetentionDays: this.handlers.onChangeRetentionDays,
        onChangeChartPalette: this.handlers.onChangeChartPalette,
        onChangeTransferSuggestionWindowDays: this.handlers.onChangeTransferSuggestionWindowDays,
        mcp: this.handlers.getMcpController?.(),
      }),
    );
  }

  hide(): void {
    this.root?.unmount();
    this.root = null;
    super.hide();
  }
}
