import { App, Modal } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import { TxnEditForm, type TxnEditFormAccount, type TxnEditMode } from '@/ui/modals/TxnEditForm';
import type { TxnFormValues } from '@/ui/modals/txnFormSchema';

export interface TxnEditModalOptions {
  readonly mode: TxnEditMode;
  readonly initial: TxnFormValues;
  readonly accounts: readonly TxnEditFormAccount[];
  readonly categories: readonly string[];
  readonly onSubmit: (values: TxnFormValues) => Promise<void> | void;
  readonly onSoftDelete?: () => Promise<void> | void;
}

export class TxnEditModal extends Modal {
  private root: Root | null = null;
  private readonly options: TxnEditModalOptions;

  constructor(app: App, options: TxnEditModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass(PLUGIN_ROOT_CLASS);
    this.contentEl.addClass('jim-txn-modal');
    this.root = createRoot(this.contentEl);
    this.root.render(
      createElement(TxnEditForm, {
        mode: this.options.mode,
        initial: this.options.initial,
        accounts: this.options.accounts,
        categories: this.options.categories,
        onSubmit: async (values) => {
          await this.options.onSubmit(values);
          this.close();
        },
        onSoftDelete: this.options.onSoftDelete
          ? async () => {
              await this.options.onSoftDelete!();
              this.close();
            }
          : undefined,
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
