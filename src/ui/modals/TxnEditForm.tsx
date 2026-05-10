import { useMemo, useState } from 'react';
import { txnFormSchema, type TxnFormValues } from '@/ui/modals/txnFormSchema';

export interface TxnEditFormAccount {
  readonly id: string;
  readonly name: string;
}

export type TxnEditMode = 'create' | 'edit';

export interface TxnEditFormProps {
  readonly mode: TxnEditMode;
  readonly initial: TxnFormValues;
  readonly accounts: readonly TxnEditFormAccount[];
  readonly onSubmit: (values: TxnFormValues) => Promise<void> | void;
  readonly onSoftDelete?: () => Promise<void> | void;
  readonly onCancel: () => void;
}

export function TxnEditForm(props: TxnEditFormProps) {
  const [values, setValues] = useState<TxnFormValues>(props.initial);
  const [touchedTxnId, setTouchedTxnId] = useState(false);
  const [busy, setBusy] = useState(false);

  const validation = useMemo(() => txnFormSchema.safeParse(values), [values]);
  const errors = !validation.success
    ? Object.fromEntries(validation.error.issues.map((i) => [String(i.path[0] ?? '_'), i.message]))
    : ({} as Record<string, string>);

  const update = <K extends keyof TxnFormValues>(key: K, v: TxnFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: v }));

  const handleSubmit = async () => {
    if (!validation.success || busy) return;
    setBusy(true);
    try {
      await props.onSubmit(validation.data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="jim-txn-edit-form"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSubmit();
      }}
    >
      <h2 className="jim-form-title">
        {props.mode === 'create' ? 'Create transaction' : 'Edit transaction'}
      </h2>
      <Field label="Date" error={errors.date}>
        <input type="date" value={values.date} onChange={(e) => update('date', e.target.value)} />
      </Field>
      <Field label="Original amount" error={errors.original_amount}>
        <input
          type="number"
          step="0.01"
          value={values.original_amount}
          onChange={(e) => update('original_amount', Number(e.target.value))}
        />
      </Field>
      <Field label="Currency" error={errors.original_currency}>
        <input
          value={values.original_currency}
          maxLength={3}
          onChange={(e) => update('original_currency', e.target.value.toUpperCase())}
        />
      </Field>
      <Field label="Category" error={errors.category}>
        <input value={values.category} onChange={(e) => update('category', e.target.value)} />
      </Field>
      <Field label="Description" error={errors.description}>
        <input value={values.description} onChange={(e) => update('description', e.target.value)} />
      </Field>
      <Field label="Account" error={errors.account_id}>
        <select value={values.account_id} onChange={(e) => update('account_id', e.target.value)}>
          {props.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="External transaction id">
        <input
          value={values.transaction_id}
          onChange={(e) => {
            setTouchedTxnId(true);
            update('transaction_id', e.target.value);
          }}
        />
        {touchedTxnId && <p className="jim-warn">⚠ external bank id — change with care</p>}
      </Field>
      <Field label="Transfer id">
        <input value={values.transfer_id} onChange={(e) => update('transfer_id', e.target.value)} />
      </Field>
      <footer className="jim-form-actions">
        <button type="button" className="jim-secondary" onClick={props.onCancel}>
          Cancel
        </button>
        {props.mode === 'edit' && props.onSoftDelete && (
          <button
            type="button"
            className="jim-danger"
            onClick={() => void props.onSoftDelete!()}
            disabled={busy}
          >
            Soft delete
          </button>
        )}
        <button type="submit" className="jim-primary" disabled={!validation.success || busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </footer>
    </form>
  );
}

interface FieldProps {
  readonly label: string;
  readonly error?: string;
  readonly children: React.ReactNode;
}

function Field({ label, error, children }: FieldProps) {
  return (
    <label className="jim-form-field">
      <span className="jim-form-label">{label}</span>
      {children}
      {error && <span className="jim-form-error">{error}</span>}
    </label>
  );
}
