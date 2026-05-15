import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SettingsTabShell } from './SettingsTabShell';
import { CANVAS_PALETTE_IDS, DEFAULT_CANVAS_PALETTE_ID } from '@/charts/colorPalette';

const meta: Meta<typeof SettingsTabShell> = {
  title: 'F05+F13 / SettingsTabShell',
  component: SettingsTabShell,
  parameters: { layout: 'padded' },
  args: {
    onDownloadSample: fn(async () => ({
      status: 'written' as const,
      path: 'jim/sample.csv',
    })),
    onImportCsv: fn(async () => undefined),
    onRetentionSweep: fn(async () => undefined),
    onManageAccounts: fn(),
    onManageCategories: fn(),
    onOpenFxInspector: fn(),
    onRefetchFx: fn(async () => undefined),
    mainCurrency: 'EUR',
    retentionDays: 90,
    chartPalette: DEFAULT_CANVAS_PALETTE_ID,
    fxProviderName: 'Frankfurter (https://api.frankfurter.dev/v1)',
    dbPath: '.jim/finance/db.sqlite',
    transferSuggestionWindowDays: 5,
    onChangeMainCurrency: fn(),
    onChangeRetentionDays: fn(),
    onChangeChartPalette: fn(),
    onChangeTransferSuggestionWindowDays: fn(),
  },
  argTypes: {
    chartPalette: {
      control: 'select',
      options: CANVAS_PALETTE_IDS,
    },
  },
};
export default meta;

type Story = StoryObj<typeof SettingsTabShell>;

export const Idle: Story = {
  name: 'settings:idle',
};

export const DownloadAborted: Story = {
  name: 'settings:download-aborted',
  args: {
    onDownloadSample: fn(async () => ({
      status: 'aborted' as const,
      path: 'jim/sample.csv',
    })),
  },
};

export const ImportSlow: Story = {
  name: 'settings:import-slow',
  args: {
    onImportCsv: fn(
      async () => new Promise((resolve) => setTimeout(() => resolve(undefined), 1500)),
    ),
  },
};
