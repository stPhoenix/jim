export interface ChartTheme {
  readonly textNormal: string;
  readonly textMuted: string;
  readonly gridLine: string;
  readonly background: string;
  readonly tooltipBg: string;
  readonly tooltipBorder: string;
  readonly accent: string;
  readonly success: string;
  readonly danger: string;
  readonly warning: string;
  readonly palette: readonly string[];
}

const DEFAULT_PALETTE = [
  'var(--interactive-accent)',
  'var(--jim-color-success)',
  'var(--jim-color-warning)',
  'var(--jim-color-danger)',
  'var(--jim-color-info)',
  'var(--jim-color-orphan)',
  'var(--text-accent)',
  'var(--text-faint)',
] as const;

export const chartTheme: ChartTheme = {
  textNormal: 'var(--text-normal)',
  textMuted: 'var(--text-muted)',
  gridLine: 'var(--background-modifier-border)',
  background: 'var(--background-secondary)',
  tooltipBg: 'var(--background-secondary)',
  tooltipBorder: 'var(--background-modifier-border)',
  accent: 'var(--interactive-accent)',
  success: 'var(--jim-color-success)',
  danger: 'var(--jim-color-danger)',
  warning: 'var(--jim-color-warning)',
  palette: DEFAULT_PALETTE,
};

export function colorForCategory(category: string): string {
  let h = 0;
  for (let i = 0; i < category.length; i++) {
    h = (h * 31 + category.charCodeAt(i)) >>> 0;
  }
  return chartTheme.palette[h % chartTheme.palette.length]!;
}
