export interface ChartTheme {
  readonly textNormal: string;
  readonly textMuted: string;
  readonly gridLine: string;
  readonly background: string;
  readonly tooltipBg: string;
  readonly tooltipBorder: string;
}

export const chartTheme: ChartTheme = {
  textNormal: 'var(--text-normal)',
  textMuted: 'var(--text-muted)',
  gridLine: 'var(--background-modifier-border)',
  background: 'var(--background-secondary)',
  tooltipBg: 'var(--background-secondary)',
  tooltipBorder: 'var(--background-modifier-border)',
};
