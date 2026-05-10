import { useId, useState } from 'react';
import type { Transaction } from '@/transactions/types';

export interface TransferPairEditValues {
  readonly date: string;
  readonly amount: number;
  readonly category: string;
  readonly description: string;
}

export interface TransferPairEditFormProps {
  readonly halves: readonly [Transaction, Transaction];
  readonly accountNameById: ReadonlyMap<string, string>;
  readonly onSubmit: (values: TransferPairEditValues) => Promise<void> | void;
  readonly onCancel: () => void;
}

export function TransferPairEditForm(props: TransferPairEditFormProps) {
  const [a, b] = props.halves;
  const negative = a.original_amount < 0 ? a : b;
  const positive = a.original_amount < 0 ? b : a;
  const [values, setValues] = useState<TransferPairEditValues>({
    date: negative.date,
    amount: Math.abs(negative.original_amount),
    category: negative.category,
    description: negative.description,
  });
  const [busy, setBusy] = useState(false);
  const dateValid = values.date.length === 10;
  const amountValid = values.amount > 0;
  const categoryValid = values.category.length > 0;
  const valid = dateValid && amountValid && categoryValid;

  const dateId = useId();
  const amountId = useId();
  const categoryId = useId();
  const descriptionId = useId();

  const handleSubmit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await props.onSubmit(values);
    } finally {
      setBusy(false);
    }
  };

  const fromName = props.accountNameById.get(negative.account_id) ?? negative.account_id;
  const toName = props.accountNameById.get(positive.account_id) ?? positive.account_id;

  return (
    <form
      className="jim-transfer-pair-form"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
    >
      <header>
        <h2 className="jim-form-title">Edit transfer pair</h2>
        <p className="jim-form-helper">
          From <strong>{fromName}</strong> to <strong>{toName}</strong>. Amount applies with
          opposite signs to each leg.
        </p>
      </header>
      <label className="jim-form-field" htmlFor={dateId}>
        <span className="jim-form-label">
          Date
          <span className="jim-form-required" aria-hidden>
            {' '}
            *
          </span>
        </span>
        <input
          id={dateId}
          type="date"
          value={values.date}
          aria-invalid={!dateValid}
          onChange={(e) => setValues({ ...values, date: e.target.value })}
        />
      </label>
      <label className="jim-form-field" htmlFor={amountId}>
        <span className="jim-form-label">
          Amount
          <span className="jim-form-required" aria-hidden>
            {' '}
            *
          </span>
        </span>
        <input
          id={amountId}
          type="number"
          step="0.01"
          value={values.amount}
          aria-invalid={!amountValid}
          onChange={(e) => setValues({ ...values, amount: Number(e.target.value) })}
        />
        {!amountValid && (
          <span className="jim-form-error" role="alert">
            Amount must be positive — sign is applied per leg.
          </span>
        )}
      </label>
      <label className="jim-form-field" htmlFor={categoryId}>
        <span className="jim-form-label">
          Category
          <span className="jim-form-required" aria-hidden>
            {' '}
            *
          </span>
        </span>
        <input
          id={categoryId}
          value={values.category}
          aria-invalid={!categoryValid}
          onChange={(e) => setValues({ ...values, category: e.target.value })}
        />
      </label>
      <label className="jim-form-field" htmlFor={descriptionId}>
        <span className="jim-form-label">Description</span>
        <input
          id={descriptionId}
          value={values.description}
          onChange={(e) => setValues({ ...values, description: e.target.value })}
        />
      </label>
      <footer className="jim-form-actions">
        <span className="jim-form-actions-spacer" />
        <button type="button" className="jim-tertiary" onClick={props.onCancel}>
          Cancel
        </button>
        <button type="submit" className="jim-primary" disabled={!valid || busy}>
          {busy ? 'Saving…' : 'Save pair'}
        </button>
      </footer>
    </form>
  );
}
