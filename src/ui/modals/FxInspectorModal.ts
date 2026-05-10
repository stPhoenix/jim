import { App, Modal } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import type { FinanceDb } from '@/db/financeDb';
import type { FxConverter } from '@/fx/convert';
import { FxInspectorPanel } from '@/ui/modals/FxInspectorPanel';

export interface FxInspectorModalOptions {
  readonly db: FinanceDb;
  readonly converter: FxConverter;
}

export class FxInspectorModal extends Modal {
  private root: Root | null = null;
  private readonly options: FxInspectorModalOptions;

  constructor(app: App, options: FxInspectorModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass(PLUGIN_ROOT_CLASS);
    this.contentEl.addClass('jim-fx-inspector');
    this.root = createRoot(this.contentEl);
    this.root.render(
      createElement(FxInspectorPanel, {
        db: this.options.db,
        converter: this.options.converter,
      }),
    );
  }

  onClose(): void {
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }
}
