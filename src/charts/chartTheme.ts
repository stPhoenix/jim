export interface ChartTheme {
  readonly textNormal: string;
  readonly textMuted: string;
  readonly background: string;
  readonly accent: string;
  readonly success: string;
  readonly danger: string;
  readonly palette: readonly string[];
}

const DEFAULT_PALETTE = [
  'var(--color-accent, #7f6df2)',
  'var(--color-green, #43a35e)',
  'var(--color-orange, #e6a23c)',
  'var(--color-red, #e35d6a)',
  'var(--color-cyan, #4a90e2)',
  'var(--color-purple, #b072ff)',
  'var(--color-yellow, #d8b53e)',
  'var(--color-pink, #d76aaf)',
] as const;

export const chartTheme: ChartTheme = {
  textNormal: 'var(--text-normal)',
  textMuted: 'var(--text-muted)',
  background: 'var(--background-secondary)',
  accent: 'var(--interactive-accent)',
  success: 'var(--color-green, #43a35e)',
  danger: 'var(--color-red, #e35d6a)',
  palette: DEFAULT_PALETTE,
};

export function colorForCategory(category: string): string {
  let h = 0;
  for (let i = 0; i < category.length; i++) {
    h = (h * 31 + category.charCodeAt(i)) >>> 0;
  }
  return chartTheme.palette[h % chartTheme.palette.length]!;
}
