import { App, Modal } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import {
  BulkEditForm,
  type BulkEditFormAccount,
  type BulkEditFormInitial,
  type BulkEditPairedConflicts,
} from '@/ui/modals/BulkEditForm';
import type {
  BulkEditConflictResolutions,
  BulkEditFormValues,
} from '@/ui/modals/bulkEditFormSchema';

export interface BulkEditModalOptions {
  readonly initial: BulkEditFormInitial;
  readonly categories: readonly string[];
  readonly accounts: readonly BulkEditFormAccount[];
  readonly pairedConflictsByField: BulkEditPairedConflicts;
  readonly onSubmit: (
    values: BulkEditFormValues,
    conflictResolution: BulkEditConflictResolutions,
  ) => Promise<void> | void;
  readonly onCancel?: () => void;
}

export class BulkEditModal extends Modal {
  private root: Root | null = null;
  private readonly options: BulkEditModalOptions;
  private submitted = false;
  private cancelled = false;

  constructor(app: App, options: BulkEditModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass(PLUGIN_ROOT_CLASS);
    this.contentEl.addClass('jim-bulk-modal');
    this.root = createRoot(this.contentEl);
    this.root.render(
      createElement(BulkEditForm, {
        initial: this.options.initial,
        categories: this.options.categories,
        accounts: this.options.accounts,
        pairedConflictsByField: this.options.pairedConflictsByField,
        onSubmit: async (values, resolution) => {
          this.submitted = true;
          await this.options.onSubmit(values, resolution);
          this.close();
        },
        onCancel: () => this.cancel(),
      }),
    );
  }

  onClose(): void {
    if (!this.submitted && !this.cancelled) {
      this.cancelled = true;
      this.options.onCancel?.();
    }
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }

  private cancel(): void {
    if (this.cancelled || this.submitted) {
      this.close();
      return;
    }
    this.cancelled = true;
    this.options.onCancel?.();
    this.close();
  }
}
