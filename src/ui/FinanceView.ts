import { ItemView, type WorkspaceLeaf } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Logger } from '@/logging/logger';
import { LoggerContext } from '@/runtime/loggerContext';
import type { FinanceDb } from '@/db/financeDb';
import type { FxProvider } from '@/fx/types';
import { FinanceViewBody } from '@/ui/dashboard/FinanceViewBody';
import { FinanceViewShell } from '@/ui/FinanceViewShell';
import { CATEGORIES_PANEL_HEADER_ID } from '@/ui/widgets/CategoriesPanel';
import { FINANCE_ROOT_CLASS, PLUGIN_ROOT_CLASS, VIEW_TYPE_FINANCE } from '@/types';
import { useTransferSuggestionsStore } from '@/state/transferSuggestionsStore';
import type { CanvasPaletteId } from '@/charts/colorPalette';

export type FinanceDbProvider = () => Promise<FinanceDb>;

export interface FinanceViewDeps {
  readonly logger: Logger;
  readonly dbProvider: FinanceDbProvider;
  readonly fxProvider: FxProvider;
  readonly mainCurrency: string;
  readonly chartPalette: CanvasPaletteId;
  readonly onImportCsv?: () => void;
  readonly onDownloadSample?: () => void;
  readonly onChangeMainCurrency?: (currency: string) => void;
  readonly notify?: (message: string, tone?: 'info' | 'success' | 'error') => void;
  readonly focusCategoriesPanel?: () => void;
}

export class FinanceView extends ItemView {
  private root: Root | null = null;
  private dbInstance: FinanceDb | null = null;
  private deps: FinanceViewDeps;
  private mainCurrency: string;
  private chartPalette: CanvasPaletteId;

  constructor(leaf: WorkspaceLeaf, deps: FinanceViewDeps) {
    super(leaf);
    this.deps = deps;
    this.mainCurrency = deps.mainCurrency;
    this.chartPalette = deps.chartPalette;
  }

  setMainCurrency(currency: string): void {
    if (currency === this.mainCurrency) return;
    this.mainCurrency = currency;
    this.renderBody();
  }

  setChartPalette(id: CanvasPaletteId): void {
    if (id === this.chartPalette) return;
    this.chartPalette = id;
    this.renderBody();
  }

  focusCategoriesPanel(): void {
    const el = this.containerEl.querySelector<HTMLElement>(`#${CATEGORIES_PANEL_HEADER_ID}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.focus();
  }

  getViewType(): string {
    return VIEW_TYPE_FINANCE;
  }

  getDisplayText(): string {
    return 'Finance dashboard';
  }

  getIcon(): string {
    return 'wallet';
  }

  async onOpen(): Promise<void> {
    const host = this.containerEl.children[1] as HTMLElement;
    host.empty();
    host.addClass(PLUGIN_ROOT_CLASS);
    host.addClass(FINANCE_ROOT_CLASS);
    this.root = createRoot(host);
    this.deps.logger.debug('view.opened', { type: VIEW_TYPE_FINANCE });
    await this.loadAndRender();
  }

  private async loadAndRender(): Promise<void> {
    if (!this.root) return;

    this.root.render(
      createElement(
        LoggerContext.Provider,
        { value: this.deps.logger },
        createElement(FinanceViewShell, { state: 'loading' }),
      ),
    );

    try {
      this.dbInstance = await this.deps.dbProvider();
      this.renderBody();
      useTransferSuggestionsStore.getState().requestRecompute();
    } catch (error) {
      if (!this.root) return;
      this.deps.logger.error('view.dbLoadFailed', { error: String(error) });
      this.root.render(
        createElement(
          LoggerContext.Provider,
          { value: this.deps.logger },
          createElement(FinanceViewShell, {
            state: 'error',
            errorMessage: String(error),
            onRetry: () => {
              void this.loadAndRender();
            },
          }),
        ),
      );
    }
  }

  private renderBody(): void {
    if (!this.root || !this.dbInstance) return;
    this.root.render(
      createElement(
        LoggerContext.Provider,
        { value: this.deps.logger },
        createElement(FinanceViewBody, {
          db: this.dbInstance,
          mainCurrency: this.mainCurrency,
          chartPalette: this.chartPalette,
          fxProvider: this.deps.fxProvider,
          logger: this.deps.logger,
          app: this.app,
          onImportCsv: this.deps.onImportCsv,
          onDownloadSample: this.deps.onDownloadSample,
          onChangeMainCurrency: this.deps.onChangeMainCurrency,
          notify: this.deps.notify,
        }),
      ),
    );
  }

  async onClose(): Promise<void> {
    this.root?.unmount();
    this.root = null;
    if (this.dbInstance?.isDirty()) {
      try {
        await this.dbInstance.flush();
      } catch (error) {
        this.deps.logger.error('view.dbFlushFailed', { error: String(error) });
      }
    }
    this.deps.logger.debug('view.closed', { type: VIEW_TYPE_FINANCE });
  }
}
