import { App, Modal } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import { TransferPairPrompt } from '@/ui/modals/TransferPairPrompt';

export interface TransferPairPromptResult {
  readonly choice: 'edit-pair' | 'unlink-and-edit' | 'cancel';
}

export interface TransferPairPromptOptions {
  readonly transferId: string;
  readonly onChoose: (choice: TransferPairPromptResult['choice']) => Promise<void> | void;
}

export class TransferPairPromptModal extends Modal {
  private root: Root | null = null;
  private readonly options: TransferPairPromptOptions;

  constructor(app: App, options: TransferPairPromptOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass(PLUGIN_ROOT_CLASS);
    this.contentEl.addClass('jim-transfer-prompt');
    this.root = createRoot(this.contentEl);
    this.root.render(
      createElement(TransferPairPrompt, {
        transferId: this.options.transferId,
        onChoose: async (choice) => {
          this.close();
          await this.options.onChoose(choice);
        },
      }),
    );
  }

  onClose(): void {
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }
}
