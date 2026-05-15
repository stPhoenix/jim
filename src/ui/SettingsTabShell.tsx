import { useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  CANVAS_PALETTE_IDS,
  CHART_PALETTES,
  type CanvasPaletteId,
  isCanvasPaletteId,
} from '@/charts/colorPalette';
import { MCPSection } from '@/ui/MCPSection';
import { SUGGESTION_WINDOW_HELPER, SuggestionWindowField } from '@/ui/SuggestionWindowField';
import type { McpSnapshot } from '@/mcp';

export interface McpController {
  readonly vaultName: string;
  readonly getSnapshot: () => McpSnapshot;
  readonly subscribe: (listener: () => void) => () => void;
  readonly setEnabled: (next: boolean) => Promise<void>;
  readonly setPort: (port: number | null) => Promise<void>;
  readonly regenerateToken: () => Promise<void>;
  readonly copy: (text: string) => Promise<void>;
  readonly confirmRegenerate: () => Promise<boolean>;
  readonly notify: (message: string, tone: 'info' | 'success' | 'error') => void;
}

export interface SettingsTabShellProps {
  readonly onDownloadSample: () => Promise<{ status: 'written' | 'aborted'; path: string }>;
  readonly onImportCsv: () => Promise<unknown>;
  readonly onRetentionSweep: () => Promise<unknown>;
  readonly onManageAccounts: () => void;
  readonly onManageCategories: () => void;
  readonly onOpenFxInspector?: () => void;
  readonly onRefetchFx?: () => Promise<unknown>;
  readonly mainCurrency: string;
  readonly retentionDays: number;
  readonly chartPalette: CanvasPaletteId;
  readonly fxProviderName: string;
  readonly dbPath: string;
  readonly transferSuggestionWindowDays: number;
  readonly onChangeMainCurrency?: (currency: string) => void;
  readonly onChangeRetentionDays?: (days: number) => void;
  readonly onChangeChartPalette?: (id: CanvasPaletteId) => void;
  readonly onChangeTransferSuggestionWindowDays?: (days: number) => void;
  readonly mcp?: McpController;
}

type Busy = 'download' | 'import' | 'sweep' | 'refetch' | null;

export function SettingsTabShell(props: SettingsTabShellProps) {
  const [busy, setBusy] = useState<Busy>(null);
  const [last, setLast] = useState<string | null>(null);
  const [retentionDays, setRetentionDays] = useState(props.retentionDays);
  const [mainCurrency, setMainCurrency] = useState(props.mainCurrency);
  const [chartPalette, setChartPalette] = useState<CanvasPaletteId>(props.chartPalette);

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
    <section className="jim-settings-root">
      <header>
        <h2 className="jim-form-title">Jim — Finance settings</h2>
        <p className="jim-form-helper">
          Configure currency, retention, and CSV import behaviour for the Jim plugin.
        </p>
      </header>

      {props.mcp && <MCPSectionHost controller={props.mcp} />}

      <SettingsSection
        title="CSV import"
        helper="Pick a CSV file matching the documented schema to import transactions."
      >
        <button
          type="button"
          className="jim-settings-button"
          onClick={() => void handleImport()}
          disabled={busy !== null}
        >
          {busy === 'import' ? 'Importing…' : 'Import CSV'}
        </button>
      </SettingsSection>

      <SettingsSection
        title="Sample CSV"
        helper="Download a sample CSV file showing the exact column layout the importer expects."
      >
        <button
          type="button"
          className="jim-settings-button jim-secondary"
          onClick={() => void handleDownload()}
          disabled={busy !== null}
        >
          {busy === 'download' ? 'Working…' : 'Download sample CSV'}
        </button>
      </SettingsSection>

      <SettingsSection
        title="Accounts"
        helper="Rename, color, archive accounts and edit opening-balance entries."
      >
        <button
          type="button"
          className="jim-settings-button jim-secondary"
          onClick={props.onManageAccounts}
          disabled={busy !== null}
        >
          Manage accounts
        </button>
      </SettingsSection>

      <SettingsSection
        title="Categories"
        helper="Add, rename, or remove category entries. Opens the dashboard widget."
      >
        <button
          type="button"
          className="jim-settings-button jim-secondary"
          onClick={props.onManageCategories}
          disabled={busy !== null}
        >
          Manage categories
        </button>
      </SettingsSection>

      <SettingsSection
        title="Retention"
        helper="Hard-delete soft-deleted transactions older than the retention window."
      >
        <label className="jim-settings-inline">
          <span>Retention days</span>
          <input
            type="number"
            min={1}
            value={retentionDays}
            onChange={(e) => {
              const v = Math.max(1, Number(e.target.value));
              setRetentionDays(v);
              props.onChangeRetentionDays?.(v);
            }}
          />
        </label>
        <button
          type="button"
          className="jim-settings-button jim-secondary"
          onClick={() => void handleSweep()}
          disabled={busy !== null}
        >
          {busy === 'sweep' ? 'Sweeping…' : 'Run retention sweep now'}
        </button>
      </SettingsSection>

      <SettingsSection
        title="Chart palette"
        helper="Colour palette used by the pie charts and the cashflow chart."
      >
        <label className="jim-settings-inline">
          <span>Palette</span>
          <select
            value={chartPalette}
            onChange={(e) => {
              const next = e.target.value;
              if (isCanvasPaletteId(next)) {
                setChartPalette(next);
                props.onChangeChartPalette?.(next);
              }
            }}
          >
            {CANVAS_PALETTE_IDS.map((id) => (
              <option key={id} value={id}>
                {CHART_PALETTES[id].label}
              </option>
            ))}
          </select>
        </label>
      </SettingsSection>

      <SettingsSection title="Transfers" helper={SUGGESTION_WINDOW_HELPER}>
        <SuggestionWindowField
          value={props.transferSuggestionWindowDays}
          onChange={(days) => props.onChangeTransferSuggestionWindowDays?.(days)}
        />
      </SettingsSection>

      <SettingsSection title="FX" helper="Main currency, provider, and rate-cache tools.">
        <label className="jim-settings-inline">
          <span>Main currency</span>
          <input
            maxLength={3}
            value={mainCurrency}
            onChange={(e) => {
              const v = e.target.value.toUpperCase();
              setMainCurrency(v);
              props.onChangeMainCurrency?.(v);
            }}
          />
        </label>
        <p className="jim-settings-readonly">
          Provider: <code>{props.fxProviderName}</code>
        </p>
        <p className="jim-settings-readonly">
          DB path: <code>{props.dbPath}</code>
        </p>
        <span className="jim-action-cluster">
          {props.onRefetchFx && (
            <button
              type="button"
              className="jim-settings-button jim-secondary"
              onClick={() => void handleRefetch()}
              disabled={busy !== null}
            >
              {busy === 'refetch' ? 'Refetching…' : 'Re-fetch missing FX rates'}
            </button>
          )}
          {props.onOpenFxInspector && (
            <button
              type="button"
              className="jim-settings-button jim-tertiary"
              onClick={props.onOpenFxInspector}
              disabled={busy !== null}
            >
              Open FX rate inspector
            </button>
          )}
        </span>
      </SettingsSection>

      {last !== null && (
        <p className="jim-settings-status" role="status">
          {last}
        </p>
      )}
    </section>
  );
}

interface SettingsSectionProps {
  readonly title: string;
  readonly helper?: string;
  readonly children: ReactNode;
}

function SettingsSection({ title, helper, children }: SettingsSectionProps) {
  return (
    <section className="jim-panel-section jim-settings-section">
      <div className="jim-panel-section-title">
        <h3>{title}</h3>
        {helper && <p className="jim-form-helper">{helper}</p>}
      </div>
      <div className="jim-settings-section-body">{children}</div>
    </section>
  );
}

function MCPSectionHost({ controller }: { readonly controller: McpController }) {
  const snap = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  return (
    <MCPSection
      enabled={snap.enabled}
      port={snap.port}
      token={snap.token}
      status={snap.status}
      vaultName={controller.vaultName}
      onToggleEnabled={(next) => void controller.setEnabled(next)}
      onChangePort={(port) => void controller.setPort(port)}
      onCopyToken={(token) => controller.copy(token)}
      onRegenerateToken={() => controller.regenerateToken()}
      onCopySnippet={(snippet) => controller.copy(snippet)}
      confirmRegenerate={() => controller.confirmRegenerate()}
      notify={controller.notify}
    />
  );
}
