import type { TransferPairPromptResult } from '@/ui/modals/TransferPairPromptModal';

export interface TransferPairPromptProps {
  readonly transferId: string;
  readonly onChoose: (choice: TransferPairPromptResult['choice']) => Promise<void> | void;
}

export function TransferPairPrompt({ transferId, onChoose }: TransferPairPromptProps) {
  return (
    <section className="jim-pair-prompt">
      <header>
        <h2 className="jim-form-title">Edit transfer pair</h2>
        <p className="jim-form-helper">
          This row is one half of paired transfer <code>{transferId}</code>. Pick how to edit.
        </p>
      </header>
      <div className="jim-form-actions jim-pair-actions">
        <button
          type="button"
          className="jim-primary"
          onClick={() => void onChoose('edit-pair')}
          autoFocus
        >
          Edit pair together
        </button>
        <button
          type="button"
          className="jim-secondary"
          onClick={() => void onChoose('unlink-and-edit')}
        >
          Unlink and edit only this row
        </button>
        <button type="button" className="jim-tertiary" onClick={() => void onChoose('cancel')}>
          Cancel
        </button>
      </div>
    </section>
  );
}
