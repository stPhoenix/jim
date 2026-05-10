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
    <div className="jim-import-demo" style={{ position: 'relative', minHeight: 480 }}>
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
    <div
      style={{
        display: 'flex',
        gap: 8,
        marginBottom: 16,
        padding: 8,
        border: '1px dashed var(--background-modifier-border, #444)',
        borderRadius: 4,
      }}
    >
      <span style={{ alignSelf: 'center', fontSize: 12, opacity: 0.7 }}>Demo stage:</span>
      {stages.map((s) => (
        <button
          key={s}
          type="button"
          className={`jim-settings-button ${s === stage ? 'jim-stage-active' : ''}`}
          onClick={() => setStage(s)}
          style={{
            opacity: s === stage ? 1 : 0.6,
            border: s === stage ? '1px solid var(--interactive-accent, #7f6df2)' : undefined,
          }}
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
      <button type="button" className="jim-settings-button" onClick={onDownloadSample}>
        Download sample CSV
      </button>
      <details style={{ marginTop: 8 }}>
        <summary style={{ cursor: 'pointer', fontSize: 12, opacity: 0.7 }}>
          Preview sample CSV
        </summary>
        <pre
          style={{
            background: 'var(--background-secondary, #2a2a2a)',
            padding: 8,
            borderRadius: 4,
            fontSize: 11,
            overflow: 'auto',
          }}
        >
          {SAMPLE_CSV}
        </pre>
      </details>
    </section>
  );
}

interface ResultPanelProps {
  readonly summary: ImportSummary;
}

function ResultPanel({ summary }: ResultPanelProps) {
  return (
    <section
      role="status"
      style={{
        marginTop: 16,
        padding: 12,
        border: '1px solid var(--color-green, #3aa17e)',
        borderRadius: 4,
        background: 'rgba(58, 161, 126, 0.08)',
      }}
    >
      <h3 style={{ marginTop: 0, color: 'var(--color-green, #3aa17e)' }}>Import succeeded</h3>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: 13 }}>
        <li>
          Imported rows: <strong>{summary.importedRows}</strong>
        </li>
        <li>
          New accounts: <strong>{summary.newAccounts}</strong>
        </li>
        <li>
          Enriched rows: <strong>{summary.enrichedRows}</strong>
        </li>
        <li>
          Orphan transfers: <strong>{summary.orphanTransfers}</strong>
        </li>
        <li>
          FX backfill pairs queued: <strong>{summary.fxBackfillPairs.length}</strong>
        </li>
      </ul>
      {summary.fxBackfillPairs.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ cursor: 'pointer', fontSize: 12 }}>FX pairs</summary>
          <ul style={{ fontSize: 11, opacity: 0.85 }}>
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
    <section
      role="alert"
      style={{
        marginTop: 16,
        padding: 12,
        border: '1px solid var(--color-red, #c43d3d)',
        borderRadius: 4,
        background: 'rgba(196, 61, 61, 0.08)',
      }}
    >
      <h3 style={{ marginTop: 0, color: 'var(--color-red, #c43d3d)' }}>
        Import rejected — validation errors
      </h3>
      <p style={{ fontSize: 13, opacity: 0.85 }}>
        No rows were inserted. Fix the rows below and re-import.
      </p>
      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Row</th>
            <th style={{ textAlign: 'left' }}>Field</th>
            <th style={{ textAlign: 'left' }}>Reason</th>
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
    <section
      role="alert"
      style={{
        marginTop: 16,
        padding: 12,
        border: '1px solid var(--color-orange, #d39c3a)',
        borderRadius: 4,
        background: 'rgba(211, 156, 58, 0.08)',
      }}
    >
      <h3 style={{ marginTop: 0, color: 'var(--color-orange, #d39c3a)' }}>
        Import rejected — transfer gate
      </h3>
      <p style={{ fontSize: 13, opacity: 0.85 }}>
        Each <code>transfer_id</code> must form a valid pair (matching amount, opposite signs, same
        currency, dates within tolerance).
      </p>
      <ul style={{ fontSize: 12 }}>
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
    <div
      aria-live="polite"
      style={{
        position: 'absolute',
        top: 8,
        right: 8,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        maxWidth: 320,
      }}
    >
      {notices.map((n, i) => (
        <div
          key={i}
          style={{
            padding: '6px 10px',
            borderRadius: 4,
            fontSize: 12,
            background: 'var(--background-secondary, #2a2a2a)',
            border: `1px solid ${noticeColor(n.tone)}`,
            color: noticeColor(n.tone),
          }}
        >
          {n.text}
        </div>
      ))}
    </div>
  );
}

function noticeColor(tone: 'info' | 'success' | 'warn' | 'error'): string {
  if (tone === 'success') return 'var(--color-green, #3aa17e)';
  if (tone === 'warn') return 'var(--color-orange, #d39c3a)';
  if (tone === 'error') return 'var(--color-red, #c43d3d)';
  return 'var(--interactive-accent, #7f6df2)';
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
    <footer
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '4px 10px',
        fontSize: 11,
        background: 'var(--background-secondary, #1e1e1e)',
        borderTop: '1px solid var(--background-modifier-border, #333)',
        opacity: 0.85,
      }}
    >
      <span style={{ opacity: 0.7 }}>jim · </span>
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

export const Idle: Story = {
  name: 'workflow:idle',
  args: { initialStage: 'idle' },
};

export const Parsing: Story = {
  name: 'workflow:parsing',
  args: { initialStage: 'parsing' },
};

export const Success: Story = {
  name: 'workflow:success',
  args: { initialStage: 'success' },
};

export const ValidationError: Story = {
  name: 'workflow:validation-error',
  args: { initialStage: 'validation-error' },
};

export const TransferGateError: Story = {
  name: 'workflow:transfer-gate-error',
  args: { initialStage: 'transfer-gate-error' },
};
