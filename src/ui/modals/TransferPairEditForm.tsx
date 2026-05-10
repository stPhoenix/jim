import { useState } from 'react';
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
  const valid = values.date.length === 10 && values.amount > 0 && values.category.length > 0;

  const handleSubmit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await props.onSubmit(values);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="jim-transfer-pair-form"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
    >
      <h2>Edit transfer pair</h2>
      <p>
        From{' '}
        <strong>{props.accountNameById.get(negative.account_id) ?? negative.account_id}</strong> to{' '}
        <strong>{props.accountNameById.get(positive.account_id) ?? positive.account_id}</strong>
      </p>
      <label className="jim-form-field">
        <span>Date</span>
        <input
          type="date"
          value={values.date}
          onChange={(e) => setValues({ ...values, date: e.target.value })}
        />
      </label>
      <label className="jim-form-field">
        <span>Amount (applied with opposite signs)</span>
        <input
          type="number"
          step="0.01"
          value={values.amount}
          onChange={(e) => setValues({ ...values, amount: Number(e.target.value) })}
        />
      </label>
      <label className="jim-form-field">
        <span>Category</span>
        <input
          value={values.category}
          onChange={(e) => setValues({ ...values, category: e.target.value })}
        />
      </label>
      <label className="jim-form-field">
        <span>Description</span>
        <input
          value={values.description}
          onChange={(e) => setValues({ ...values, description: e.target.value })}
        />
      </label>
      <footer className="jim-form-actions">
        <button type="button" className="jim-secondary" onClick={props.onCancel}>
          Cancel
        </button>
        <button type="submit" className="jim-primary" disabled={!valid || busy}>
          {busy ? 'Saving…' : 'Save pair'}
        </button>
      </footer>
    </form>
  );
}
