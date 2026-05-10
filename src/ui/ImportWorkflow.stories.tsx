import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { SAMPLE_CSV } from '@/csv/sample';
import type { ImportRowError, ImportSummary, ImportTransferError } from '@/import/types';

type Stage = 'idle' | 'parsing' | 'success' | 'validation-error' | 'transfer-gate-error';

const SUCCESS_SUMMARY: ImportSummary = {
  importedRows: 6,
  newAccounts: 3,
  enrichedRows: 0,
  orphanTransfers: 0,
  fxBackfillPairs: [
    { date: '2026-04-01', currency: 'EUR' },
    { date: '2026-04-15', currency: 'USD' },
  ],
};

const ROW_ERRORS: readonly ImportRowError[] = [
  { row: 3, field: 'amount', reason: 'Expected number, received "abc"' },
  { row: 7, field: 'date', reason: 'Invalid ISO date "2026-13-40"' },
  { row: 12, field: 'currency', reason: 'Expected 3-letter ISO code, received "EURO"' },
];

const TRANSFER_ERRORS: readonly ImportTransferError[] = [
  { transfer_id: 'xfer-001', reason: 'amount-mismatch: -200.00 vs +220.00' },
  { transfer_id: 'xfer-002', reason: 'currency-mismatch: EUR vs USD' },
];

interface ImportWorkflowDemoProps {
  readonly initialStage: Stage;
}

function ImportWorkflowDemo({ initialStage }: ImportWorkflowDemoProps) {
  const [stage, setStage] = useState<Stage>(initialStage);

  return (
    <div className="jim-import-demo">
      <Stepper stage={stage} setStage={setStage} />

      <ImportPanel
        onPickFile={() => setStage('parsing')}
        onDownloadSample={fn()}
        disabled={stage === 'parsing'}
      />

      {stage === 'success' && <ResultPanel summary={SUCCESS_SUMMARY} />}
      {stage === 'validation-error' && <ValidationErrorPanel errors={ROW_ERRORS} />}
      {stage === 'transfer-gate-error' && <TransferGatePanel errors={TRANSFER_ERRORS} />}

      <NoticeStack stage={stage} />
      <StatusBar stage={stage} />
    </div>
  );
}

interface StepperProps {
  readonly stage: Stage;
  readonly setStage: (s: Stage) => void;
}

function Stepper({ stage, setStage }: StepperProps) {
  const stages: Stage[] = ['idle', 'parsing', 'success', 'validation-error', 'transfer-gate-error'];
  return (
    <div className="jim-import-stepper">
      <span className="jim-import-stepper-label">Demo stage:</span>
      {stages.map((s) => (
        <button
          key={s}
          type="button"
          className={`jim-settings-button jim-import-stage-btn${s === stage ? ' jim-import-stage-active' : ''}`}
          onClick={() => setStage(s)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

interface ImportPanelProps {
  readonly onPickFile: () => void;
  readonly onDownloadSample: () => void;
  readonly disabled: boolean;
}

function ImportPanel({ onPickFile, onDownloadSample, disabled }: ImportPanelProps) {
  return (
    <section className="jim-settings-placeholder">
      <h2>CSV import</h2>
      <p>Pick a CSV file matching the documented schema to import transactions.</p>
      <button
        type="button"
        className="jim-settings-button"
        onClick={onPickFile}
        disabled={disabled}
      >
        {disabled ? 'Importing…' : 'Import CSV'}
      </button>

      <h2>Sample CSV</h2>
      <p>Download a sample CSV file showing the exact column layout the importer expects.</p>
      <button
        type="button"
        className="jim-settings-button jim-secondary"
        onClick={onDownloadSample}
      >
        Download sample CSV
      </button>
      <details>
        <summary className="jim-import-sample-summary">Preview sample CSV</summary>
        <pre className="jim-import-sample-pre">{SAMPLE_CSV}</pre>
      </details>
    </section>
  );
}

interface ResultPanelProps {
  readonly summary: ImportSummary;
}

function ResultPanel({ summary }: ResultPanelProps) {
  return (
    <section role="status" className="jim-import-section jim-import-result">
      <h3>Import succeeded</h3>
      <ul className="jim-import-summary">
        <li>
          <span>Imported rows</span>
          <strong>{summary.importedRows}</strong>
        </li>
        <li>
          <span>New accounts</span>
          <strong>{summary.newAccounts}</strong>
        </li>
        <li>
          <span>Enriched rows</span>
          <strong>{summary.enrichedRows}</strong>
        </li>
        <li>
          <span>Orphan transfers</span>
          <strong>{summary.orphanTransfers}</strong>
        </li>
        <li>
          <span>FX backfill pairs queued</span>
          <strong>{summary.fxBackfillPairs.length}</strong>
        </li>
      </ul>
      {summary.fxBackfillPairs.length > 0 && (
        <details>
          <summary className="jim-import-sample-summary">FX pairs</summary>
          <ul className="jim-import-fx-list">
            {summary.fxBackfillPairs.map((p) => (
              <li key={`${p.date}-${p.currency}`}>
                {p.date} {p.currency}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

interface ValidationErrorPanelProps {
  readonly errors: readonly ImportRowError[];
}

function ValidationErrorPanel({ errors }: ValidationErrorPanelProps) {
  return (
    <section role="alert" className="jim-import-section jim-import-validation">
      <h3>Import rejected — validation errors</h3>
      <p className="jim-import-helper-paragraph">
        No rows were inserted. Fix the rows below and re-import.
      </p>
      <table className="jim-import-error-table">
        <thead>
          <tr>
            <th>Row</th>
            <th>Field</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {errors.map((e, i) => (
            <tr key={i}>
              <td>{e.row}</td>
              <td>
                <code>{e.field}</code>
              </td>
              <td>{e.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

interface TransferGatePanelProps {
  readonly errors: readonly ImportTransferError[];
}

function TransferGatePanel({ errors }: TransferGatePanelProps) {
  return (
    <section role="alert" className="jim-import-section jim-import-transfer-gate">
      <h3>Import rejected — transfer gate</h3>
      <p className="jim-import-helper-paragraph">
        Each <code>transfer_id</code> must form a valid pair (matching amount, opposite signs, same
        currency, dates within tolerance).
      </p>
      <ul className="jim-import-error-list">
        {errors.map((e, i) => (
          <li key={i}>
            <code>{e.transfer_id}</code> — {e.reason}
          </li>
        ))}
      </ul>
    </section>
  );
}

interface NoticeStackProps {
  readonly stage: Stage;
}

function NoticeStack({ stage }: NoticeStackProps) {
  const notices: { tone: 'info' | 'success' | 'warn' | 'error'; text: string }[] = [];
  if (stage === 'parsing') notices.push({ tone: 'info', text: 'Importing CSV…' });
  if (stage === 'success')
    notices.push({ tone: 'success', text: 'Imported 6 rows. 3 new accounts.' });
  if (stage === 'validation-error') {
    notices.push({ tone: 'error', text: 'Import rejected: 3 row errors. See settings panel.' });
  }
  if (stage === 'transfer-gate-error') {
    notices.push({ tone: 'warn', text: 'Import rejected: 2 transfer-pair issues.' });
  }
  if (notices.length === 0) return null;

  return (
    <div aria-live="polite" className="jim-import-notice-stack">
      {notices.map((n, i) => (
        <div key={i} className={`jim-import-notice jim-import-notice--${n.tone}`}>
          {n.text}
        </div>
      ))}
    </div>
  );
}

interface StatusBarProps {
  readonly stage: Stage;
}

function StatusBar({ stage }: StatusBarProps) {
  const text =
    stage === 'parsing'
      ? 'Parsing CSV… 0/6 rows'
      : stage === 'success'
        ? 'Last import: 6 rows • FX backfill: queued (2 pairs)'
        : stage === 'validation-error'
          ? 'Last import: rejected (validation)'
          : stage === 'transfer-gate-error'
            ? 'Last import: rejected (transfer gate)'
            : 'Idle';
  return (
    <footer className="jim-import-status-bar">
      <span className="jim-import-status-bar-prefix">jim · </span>
      {text}
    </footer>
  );
}

const meta: Meta<typeof ImportWorkflowDemo> = {
  title: 'Composed / Import workflow',
  component: ImportWorkflowDemo,
  parameters: { layout: 'fullscreen' },
  args: { initialStage: 'idle' },
  argTypes: {
    initialStage: {
      control: 'radio',
      options: ['idle', 'parsing', 'success', 'validation-error', 'transfer-gate-error'],
    },
  },
};
export default meta;

type Story = StoryObj<typeof ImportWorkflowDemo>;

export const Idle: Story = { name: 'workflow:idle', args: { initialStage: 'idle' } };
export const Parsing: Story = { name: 'workflow:parsing', args: { initialStage: 'parsing' } };
export const Success: Story = { name: 'workflow:success', args: { initialStage: 'success' } };
export const ValidationError: Story = {
  name: 'workflow:validation-error',
  args: { initialStage: 'validation-error' },
};
export const TransferGateError: Story = {
  name: 'workflow:transfer-gate-error',
  args: { initialStage: 'transfer-gate-error' },
};

export const NarrowViewport: Story = {
  name: 'workflow:narrow-viewport',
  globals: { jimViewport: 'narrow' },
  args: { initialStage: 'success' },
};

export const LightTheme: Story = {
  name: 'workflow:light-theme',
  globals: { jimTheme: 'light' },
  args: { initialStage: 'success' },
};
