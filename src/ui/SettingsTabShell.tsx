import { useState } from 'react';

export interface SettingsTabShellProps {
  readonly onDownloadSample: () => Promise<{ status: 'written' | 'aborted'; path: string }>;
  readonly onImportCsv: () => Promise<unknown>;
  readonly onRetentionSweep: () => Promise<unknown>;
  readonly onManageAccounts: () => void;
  readonly onOpenFxInspector?: () => void;
  readonly onRefetchFx?: () => Promise<unknown>;
  readonly mainCurrency: string;
  readonly retentionDays: number;
  readonly fxProviderName: string;
  readonly dbPath: string;
  readonly onChangeMainCurrency?: (currency: string) => void;
  readonly onChangeRetentionDays?: (days: number) => void;
}

type Busy = 'download' | 'import' | 'sweep' | 'refetch' | null;

export function SettingsTabShell(props: SettingsTabShellProps) {
  const [busy, setBusy] = useState<Busy>(null);
  const [last, setLast] = useState<string | null>(null);

  const guard = async (kind: Exclude<Busy, null>, fn: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(kind);
    setLast(null);
    try {
      setLast(await fn());
    } finally {
      setBusy(null);
    }
  };

  const handleDownload = () =>
    guard('download', async () => {
      const outcome = await props.onDownloadSample();
      return outcome.status === 'written'
        ? `Sample CSV written to ${outcome.path}`
        : `Download cancelled (${outcome.path})`;
    });
  const handleImport = () =>
    guard('import', async () => {
      await props.onImportCsv();
      return 'Import dispatched (see Notice for details).';
    });
  const handleSweep = () =>
    guard('sweep', async () => {
      await props.onRetentionSweep();
      return 'Retention sweep complete (see Notice).';
    });
  const handleRefetch = () =>
    guard('refetch', async () => {
      if (!props.onRefetchFx) return null;
      await props.onRefetchFx();
      return 'FX refetch dispatched (see Notice).';
    });

  return (
    <section className="jim-settings-placeholder">
      <h2>CSV import</h2>
      <p>Pick a CSV file matching the documented schema to import transactions.</p>
      <button
        type="button"
        className="jim-settings-button"
        onClick={() => void handleImport()}
        disabled={busy !== null}
      >
        {busy === 'import' ? 'Importing…' : 'Import CSV'}
      </button>

      <h2>Sample CSV</h2>
      <p>Download a sample CSV file showing the exact column layout the importer expects.</p>
      <button
        type="button"
        className="jim-settings-button"
        onClick={() => void handleDownload()}
        disabled={busy !== null}
      >
        {busy === 'download' ? 'Working…' : 'Download sample CSV'}
      </button>

      <h2>Accounts</h2>
      <p>Rename, color, archive accounts and edit opening-balance entries.</p>
      <button
        type="button"
        className="jim-settings-button"
        onClick={props.onManageAccounts}
        disabled={busy !== null}
      >
        Manage accounts
      </button>

      <h2>Retention</h2>
      <p>Hard-delete soft-deleted transactions older than the retention window.</p>
      <label className="jim-settings-inline">
        <span>Retention days</span>
        <input
          type="number"
          min={1}
          value={props.retentionDays}
          onChange={(e) => props.onChangeRetentionDays?.(Math.max(1, Number(e.target.value)))}
        />
      </label>
      <button
        type="button"
        className="jim-settings-button"
        onClick={() => void handleSweep()}
        disabled={busy !== null}
      >
        {busy === 'sweep' ? 'Sweeping…' : 'Run retention sweep now'}
      </button>

      <h2>FX</h2>
      <p>Main currency, provider, and rate cache tools.</p>
      <label className="jim-settings-inline">
        <span>Main currency</span>
        <input
          maxLength={3}
          value={props.mainCurrency}
          onChange={(e) => props.onChangeMainCurrency?.(e.target.value.toUpperCase())}
        />
      </label>
      <p className="jim-settings-readonly">
        Provider: <code>{props.fxProviderName}</code>
      </p>
      <p className="jim-settings-readonly">
        DB path: <code>{props.dbPath}</code>
      </p>
      {props.onRefetchFx && (
        <button
          type="button"
          className="jim-settings-button"
          onClick={() => void handleRefetch()}
          disabled={busy !== null}
        >
          {busy === 'refetch' ? 'Refetching…' : 'Re-fetch missing FX rates'}
        </button>
      )}
      {props.onOpenFxInspector && (
        <button
          type="button"
          className="jim-settings-button"
          onClick={props.onOpenFxInspector}
          disabled={busy !== null}
        >
          Open FX rate inspector
        </button>
      )}

      {last !== null && <p className="jim-settings-status">{last}</p>}
    </section>
  );
}
