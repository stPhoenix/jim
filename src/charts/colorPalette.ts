export const CANVAS_PALETTE_SIZE = 6 as const;

export const CANVAS_PALETTE_IDS = [
  'coolVivid',
  'forestSteel',
  'pastelPlate',
  'rainbow',
  'monoOcean',
  'sunset',
] as const;

export type CanvasPaletteId = (typeof CANVAS_PALETTE_IDS)[number];

export const DEFAULT_CANVAS_PALETTE_ID: CanvasPaletteId = 'coolVivid';

export interface ChartPaletteSemantic {
  readonly income: number;
  readonly expense: number;
  readonly net: number;
}

export interface ChartPalette {
  readonly id: CanvasPaletteId;
  readonly label: string;
  readonly colors: readonly [string, string, string, string, string, string];
  readonly semantic: ChartPaletteSemantic;
}

export const CHART_PALETTES: Readonly<Record<CanvasPaletteId, ChartPalette>> = {
  coolVivid: {
    id: 'coolVivid',
    label: 'Cool Vivid',
    colors: ['#00b4d8', '#0077b6', '#06d6a0', '#ffd166', '#ef476f', '#8338ec'],
    semantic: { income: 2, expense: 4, net: 1 },
  },
  forestSteel: {
    id: 'forestSteel',
    label: 'Forest & Steel',
    colors: ['#2d6a4f', '#1e6091', '#40916c', '#168aad', '#b08968', '#d4a373'],
    semantic: { income: 2, expense: 4, net: 1 },
  },
  pastelPlate: {
    id: 'pastelPlate',
    label: 'Pastel Plate',
    colors: ['#84d2f6', '#b8e0d2', '#c2c1f0', '#eac4d5', '#f6c391', '#d6eadf'],
    semantic: { income: 1, expense: 3, net: 0 },
  },
  rainbow: {
    id: 'rainbow',
    label: 'Rainbow',
    colors: ['#ef476f', '#ff924c', '#ffd166', '#06d6a0', '#00b4d8', '#8338ec'],
    semantic: { income: 3, expense: 0, net: 4 },
  },
  monoOcean: {
    id: 'monoOcean',
    label: 'Mono Ocean',
    colors: ['#caf0f8', '#90e0ef', '#00b4d8', '#0077b6', '#023e8a', '#03045e'],
    semantic: { income: 1, expense: 4, net: 3 },
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    colors: ['#f72585', '#b5179e', '#7209b7', '#560bad', '#480ca8', '#3a0ca3'],
    semantic: { income: 0, expense: 3, net: 5 },
  },
};

export function isCanvasPaletteId(value: unknown): value is CanvasPaletteId {
  return typeof value === 'string' && (CANVAS_PALETTE_IDS as readonly string[]).includes(value);
}

export function getChartPalette(id: CanvasPaletteId): ChartPalette {
  return CHART_PALETTES[id];
}

export function colorAtRank(palette: ChartPalette, rank: number): string {
  const n = palette.colors.length;
  const idx = ((rank % n) + n) % n;
  return palette.colors[idx]!;
}

export function colorForCategory(
  palette: ChartPalette,
  name: string,
  allNames: readonly string[],
): string {
  const ranked = Array.from(new Set(allNames)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const rank = ranked.indexOf(name);
  return colorAtRank(palette, rank < 0 ? 0 : rank);
}

export function withAlpha(hex: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  const byte = Math.round(a * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${byte}`;
}
