import { App, Modal } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import {
  TransferPairEditForm,
  type TransferPairEditValues,
} from '@/ui/modals/TransferPairEditForm';
import type { Transaction } from '@/transactions/types';

export interface TransferPairEditModalOptions {
  readonly halves: readonly [Transaction, Transaction];
  readonly accountNameById: ReadonlyMap<string, string>;
  readonly onSave: (values: TransferPairEditValues) => Promise<void> | void;
}

export class TransferPairEditModal extends Modal {
  private root: Root | null = null;
  private readonly options: TransferPairEditModalOptions;

  constructor(app: App, options: TransferPairEditModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass(PLUGIN_ROOT_CLASS);
    this.contentEl.addClass('jim-transfer-pair-modal');
    this.root = createRoot(this.contentEl);
    this.root.render(
      createElement(TransferPairEditForm, {
        halves: this.options.halves,
        accountNameById: this.options.accountNameById,
        onSubmit: async (values) => {
          await this.options.onSave(values);
          this.close();
        },
        onCancel: () => this.close(),
      }),
    );
  }

  onClose(): void {
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }
}
