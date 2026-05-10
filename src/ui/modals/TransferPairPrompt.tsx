import type { TransferPairPromptResult } from '@/ui/modals/TransferPairPromptModal';

export interface TransferPairPromptProps {
  readonly transferId: string;
  readonly onChoose: (choice: TransferPairPromptResult['choice']) => Promise<void> | void;
}

export function TransferPairPrompt({ transferId, onChoose }: TransferPairPromptProps) {
  return (
    <section className="jim-pair-prompt">
      <h2>Edit transfer pair</h2>
      <p>
        This row is one half of paired transfer <code>{transferId}</code>. How would you like to
        edit it?
      </p>
      <div className="jim-pair-actions">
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
