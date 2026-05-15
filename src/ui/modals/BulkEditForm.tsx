import { useId, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import {
  bulkEditFormSchema,
  type BulkEditConflictResolution,
  type BulkEditConflictResolutions,
  type BulkEditFormValues,
} from '@/ui/modals/bulkEditFormSchema';

export interface BulkEditFormAccount {
  readonly id: string;
  readonly name: string;
}

export interface BulkEditFormInitial {
  readonly count: number;
  readonly pairedCount: number;
}

export interface BulkEditPairedConflicts {
  readonly account: boolean;
  readonly type: boolean;
}

export interface BulkEditFormProps {
  readonly initial: BulkEditFormInitial;
  readonly categories: readonly string[];
  readonly accounts: readonly BulkEditFormAccount[];
  readonly pairedConflictsByField: BulkEditPairedConflicts;
  readonly onSubmit: (
    values: BulkEditFormValues,
    conflictResolution: BulkEditConflictResolutions,
  ) => Promise<void> | void;
  readonly onCancel: () => void;
}

type TypeChoice = 'sentinel' | 'income' | 'expense';

interface InternalValues {
  readonly category: string;
  readonly account_id: string;
  readonly target_type: TypeChoice;
}

const SENTINEL = '';

function buildPayload(values: InternalValues): BulkEditFormValues {
  return {
    ...(values.category !== SENTINEL ? { category: values.category } : {}),
    ...(values.account_id !== SENTINEL ? { account_id: values.account_id } : {}),
    ...(values.target_type !== 'sentinel' ? { target_type: values.target_type } : {}),
  };
}

export function BulkEditForm(props: BulkEditFormProps) {
  const [values, setValues] = useState<InternalValues>({
    category: SENTINEL,
    account_id: SENTINEL,
    target_type: 'sentinel',
  });
  const [accountResolution, setAccountResolution] =
    useState<BulkEditConflictResolution>('unlink-and-apply');
  const [typeResolution, setTypeResolution] =
    useState<BulkEditConflictResolution>('unlink-and-apply');
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const payload = useMemo(() => buildPayload(values), [values]);
  const validation = useMemo(() => bulkEditFormSchema.safeParse(payload), [payload]);
  const errors = !validation.success
    ? Object.fromEntries(validation.error.issues.map((i) => [String(i.path[0] ?? '_'), i.message]))
    : ({} as Record<string, string>);

  const allSentinel =
    values.category === SENTINEL &&
    values.account_id === SENTINEL &&
    values.target_type === 'sentinel';

  const accountChanged = values.account_id !== SENTINEL;
  const typeChanged = values.target_type !== 'sentinel';

  const showAccountConflict = accountChanged && props.pairedConflictsByField.account;
  const showTypeConflict = typeChanged && props.pairedConflictsByField.type;

  const banner =
    props.initial.pairedCount > 0
      ? `Editing ${props.initial.count} transactions (${props.initial.pairedCount} in paired transfers)`
      : `Editing ${props.initial.count} transactions`;

  const submitDisabled = allSentinel || !validation.success || busy;

  const submit = async () => {
    if (submitDisabled || !validation.success) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const resolution: BulkEditConflictResolutions = {
        ...(showAccountConflict ? { accountConflictResolution: accountResolution } : {}),
        ...(showTypeConflict ? { typeConflictResolution: typeResolution } : {}),
      };
      await props.onSubmit(validation.data, resolution);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'submit failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="jim-bulk-edit-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <header>
        <h2 className="jim-form-title">Bulk edit</h2>
        <p className="jim-form-banner" aria-live="polite">
          {banner}
        </p>
      </header>

      <Field label="Category" error={errors.category}>
        {(id, describedBy) => (
          <select
            id={id}
            aria-describedby={describedBy}
            value={values.category}
            onChange={(e) => setValues((p) => ({ ...p, category: e.target.value }))}
          >
            <option value={SENTINEL}>— no change —</option>
            {props.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Account" error={errors.account_id}>
        {(id, describedBy) => (
          <>
            <select
              id={id}
              aria-describedby={describedBy}
              value={values.account_id}
              onChange={(e) => setValues((p) => ({ ...p, account_id: e.target.value }))}
            >
              <option value={SENTINEL}>— no change —</option>
              {props.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {showAccountConflict && (
              <ConflictBlock
                pairedCount={props.initial.pairedCount}
                field="account"
                value={accountResolution}
                onChange={setAccountResolution}
              />
            )}
          </>
        )}
      </Field>

      <fieldset className="jim-form-field jim-bulk-type-fieldset" role="radiogroup">
        <legend className="jim-form-label">Type</legend>
        <label className="jim-radio-row">
          <input
            type="radio"
            name="bulk-type"
            value="sentinel"
            checked={values.target_type === 'sentinel'}
            onChange={() => setValues((p) => ({ ...p, target_type: 'sentinel' }))}
          />
          <span>— no change —</span>
        </label>
        <label className="jim-radio-row">
          <input
            type="radio"
            name="bulk-type"
            value="income"
            checked={values.target_type === 'income'}
            onChange={() => setValues((p) => ({ ...p, target_type: 'income' }))}
          />
          <ArrowUpRight size={14} className="jim-direction-income" aria-hidden />
          <span>Income</span>
        </label>
        <label className="jim-radio-row">
          <input
            type="radio"
            name="bulk-type"
            value="expense"
            checked={values.target_type === 'expense'}
            onChange={() => setValues((p) => ({ ...p, target_type: 'expense' }))}
          />
          <ArrowDownRight size={14} className="jim-direction-expense" aria-hidden />
          <span>Expense</span>
        </label>
        {showTypeConflict && (
          <ConflictBlock
            pairedCount={props.initial.pairedCount}
            field="type"
            value={typeResolution}
            onChange={setTypeResolution}
          />
        )}
      </fieldset>

      {submitError && (
        <div className="jim-form-error" role="alert">
          {submitError}
        </div>
      )}

      <footer className="jim-form-actions">
        <span className="jim-form-actions-spacer" />
        <button type="button" className="jim-tertiary" onClick={props.onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="submit"
          className="jim-primary"
          disabled={submitDisabled}
          aria-disabled={submitDisabled}
        >
          {busy ? 'Saving…' : allSentinel ? 'Save · —' : 'Save'}
        </button>
      </footer>
    </form>
  );
}

interface ConflictBlockProps {
  readonly pairedCount: number;
  readonly field: 'account' | 'type';
  readonly value: BulkEditConflictResolution;
  readonly onChange: (next: BulkEditConflictResolution) => void;
}

function ConflictBlock({ pairedCount, field, value, onChange }: ConflictBlockProps) {
  const messageBody =
    field === 'account'
      ? 'Changing their account would break the pair.'
      : 'Changing their type would break the pair (opposite signs).';
  return (
    <div
      className="jim-warn jim-bulk-conflict"
      role="group"
      aria-label={`Paired ${field} conflict`}
    >
      <p className="jim-bulk-conflict-line">
        <AlertTriangle size={14} aria-hidden /> {pairedCount} of the selected rows are paired
        transfers. {messageBody}
      </p>
      <label className="jim-radio-row">
        <input
          type="radio"
          name={`bulk-${field}-resolution`}
          value="unlink-and-apply"
          checked={value === 'unlink-and-apply'}
          onChange={() => onChange('unlink-and-apply')}
        />
        <span>Unlink affected pairs and apply</span>
      </label>
      <label className="jim-radio-row">
        <input
          type="radio"
          name={`bulk-${field}-resolution`}
          value="skip"
          checked={value === 'skip'}
          onChange={() => onChange('skip')}
        />
        <span>Skip these rows</span>
      </label>
    </div>
  );
}

interface FieldProps {
  readonly label: string;
  readonly error?: string;
  readonly children: (id: string, describedBy: string | undefined) => ReactNode;
}

function Field({ label, error, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-err`;
  const describedBy = error ? errorId : undefined;
  return (
    <label className="jim-form-field" htmlFor={id}>
      <span className="jim-form-label">{label}</span>
      {children(id, describedBy)}
      {error && (
        <span id={errorId} className="jim-form-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
