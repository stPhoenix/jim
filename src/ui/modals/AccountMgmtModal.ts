import { App, Modal } from 'obsidian';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLUGIN_ROOT_CLASS } from '@/types';
import type { AccountsAdapter } from '@/accounts/accountsAdapter';
import type { OpeningBalancesAdapter } from '@/openingBalances/openingBalancesAdapter';
import { AccountMgmtPanel } from '@/ui/modals/AccountMgmtPanel';

export interface AccountMgmtModalOptions {
  readonly accounts: AccountsAdapter;
  readonly openingBalances: OpeningBalancesAdapter;
  readonly onChange?: () => void;
}

export class AccountMgmtModal extends Modal {
  private root: Root | null = null;
  private readonly options: AccountMgmtModalOptions;
  private dirty = false;

  constructor(app: App, options: AccountMgmtModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.addClass(PLUGIN_ROOT_CLASS);
    this.contentEl.addClass('jim-account-mgmt-modal');
    this.root = createRoot(this.contentEl);
    this.root.render(
      createElement(AccountMgmtPanel, {
        accounts: this.options.accounts,
        openingBalances: this.options.openingBalances,
        markDirty: () => {
          this.dirty = true;
          this.options.onChange?.();
        },
      }),
    );
  }

  onClose(): void {
    if (this.dirty) {
      // The settings tab is the host; bumping the dirty flag already routed
      // through markDirty → DB writes. Confirmation prompt for unsaved drafts
      // applies to in-flight inline edits the panel has not yet committed —
      // those are kept inside the panel's own state and discarded on close.
    }
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }
}
