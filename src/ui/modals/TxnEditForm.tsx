import { useId, useMemo, useState, type ReactNode } from 'react';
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
  readonly categories: readonly string[];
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
      <header>
        <h2 className="jim-form-title">
          {props.mode === 'create' ? 'Create transaction' : 'Edit transaction'}
        </h2>
        <p className="jim-form-helper">Adjust amount, category, account, or transfer linkage.</p>
      </header>
      <Field label="Date" required error={errors.date}>
        {(id, describedBy) => (
          <input
            id={id}
            type="date"
            value={values.date}
            aria-describedby={describedBy}
            aria-invalid={!!errors.date}
            onChange={(e) => update('date', e.target.value)}
          />
        )}
      </Field>
      <Field label="Original amount" required error={errors.original_amount}>
        {(id, describedBy) => (
          <input
            id={id}
            type="number"
            step="0.01"
            value={values.original_amount}
            aria-describedby={describedBy}
            aria-invalid={!!errors.original_amount}
            onChange={(e) => update('original_amount', Number(e.target.value))}
          />
        )}
      </Field>
      <Field label="Currency" required error={errors.original_currency}>
        {(id, describedBy) => (
          <input
            id={id}
            value={values.original_currency}
            maxLength={3}
            aria-describedby={describedBy}
            aria-invalid={!!errors.original_currency}
            onChange={(e) => update('original_currency', e.target.value.toUpperCase())}
          />
        )}
      </Field>
      <Field label="Category" required error={errors.category}>
        {(id, describedBy) => (
          <select
            id={id}
            value={values.category}
            aria-describedby={describedBy}
            aria-invalid={!!errors.category}
            onChange={(e) => update('category', e.target.value)}
          >
            {values.category !== '' && !props.categories.includes(values.category) && (
              <option value={values.category}>{values.category}</option>
            )}
            {props.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Description" error={errors.description}>
        {(id, describedBy) => (
          <input
            id={id}
            value={values.description}
            aria-describedby={describedBy}
            onChange={(e) => update('description', e.target.value)}
          />
        )}
      </Field>
      <Field label="Account" required error={errors.account_id}>
        {(id, describedBy) => (
          <select
            id={id}
            value={values.account_id}
            aria-describedby={describedBy}
            aria-invalid={!!errors.account_id}
            onChange={(e) => update('account_id', e.target.value)}
          >
            {props.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label="External transaction id"
        helper={touchedTxnId ? '⚠ external bank id — change with care' : undefined}
        helperTone="warn"
      >
        {(id) => (
          <input
            id={id}
            value={values.transaction_id}
            onChange={(e) => {
              setTouchedTxnId(true);
              update('transaction_id', e.target.value);
            }}
          />
        )}
      </Field>
      <Field label="Transfer id">
        {(id) => (
          <input
            id={id}
            value={values.transfer_id}
            onChange={(e) => update('transfer_id', e.target.value)}
          />
        )}
      </Field>
      <footer className="jim-form-actions">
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
        <span className="jim-form-actions-spacer" />
        <button type="button" className="jim-tertiary" onClick={props.onCancel}>
          Cancel
        </button>
        <button type="submit" className="jim-primary" disabled={!validation.success || busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </footer>
    </form>
  );
}

interface FieldProps {
  readonly label: string;
  readonly required?: boolean;
  readonly error?: string;
  readonly helper?: string;
  readonly helperTone?: 'warn' | 'muted';
  readonly children: (id: string, describedBy: string | undefined) => ReactNode;
}

function Field({ label, required, error, helper, helperTone = 'muted', children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-err`;
  const helperId = `${id}-help`;
  const describedBy =
    [error ? errorId : null, helper ? helperId : null].filter(Boolean).join(' ') || undefined;
  return (
    <label className="jim-form-field" htmlFor={id}>
      <span className="jim-form-label">
        {label}
        {required && (
          <span className="jim-form-required" aria-hidden>
            {' '}
            *
          </span>
        )}
      </span>
      {children(id, describedBy)}
      {helper && (
        <span id={helperId} className={helperTone === 'warn' ? 'jim-warn' : 'jim-form-helper'}>
          {helper}
        </span>
      )}
      {error && (
        <span id={errorId} className="jim-form-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
