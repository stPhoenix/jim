import { describe, expect, it } from 'vitest';
import {
  CANVAS_PALETTE_IDS,
  CANVAS_PALETTE_SIZE,
  CHART_PALETTES,
  DEFAULT_CANVAS_PALETTE_ID,
  colorAtRank,
  colorForCategory,
  getChartPalette,
  isCanvasPaletteId,
} from '@/charts/colorPalette';

describe('colorPalette catalogue', () => {
  it('has six palettes with six colours each', () => {
    expect(CANVAS_PALETTE_IDS).toHaveLength(6);
    for (const id of CANVAS_PALETTE_IDS) {
      const palette = CHART_PALETTES[id];
      expect(palette.id).toBe(id);
      expect(palette.colors).toHaveLength(CANVAS_PALETTE_SIZE);
      for (const c of palette.colors) {
        expect(c).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it('semantic indices fall within colour range', () => {
    for (const id of CANVAS_PALETTE_IDS) {
      const { semantic } = CHART_PALETTES[id];
      for (const idx of [semantic.income, semantic.expense, semantic.net]) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(CANVAS_PALETTE_SIZE);
      }
    }
  });

  it('default palette resolves to coolVivid', () => {
    expect(DEFAULT_CANVAS_PALETTE_ID).toBe('coolVivid');
    expect(getChartPalette(DEFAULT_CANVAS_PALETTE_ID).colors[0]).toBe('#00b4d8');
  });
});

describe('isCanvasPaletteId', () => {
  it('accepts every catalogue id', () => {
    for (const id of CANVAS_PALETTE_IDS) {
      expect(isCanvasPaletteId(id)).toBe(true);
    }
  });

  it('rejects unknown strings and non-strings', () => {
    expect(isCanvasPaletteId('unknown')).toBe(false);
    expect(isCanvasPaletteId('')).toBe(false);
    expect(isCanvasPaletteId(null)).toBe(false);
    expect(isCanvasPaletteId(undefined)).toBe(false);
    expect(isCanvasPaletteId(42)).toBe(false);
    expect(isCanvasPaletteId({})).toBe(false);
  });
});

describe('colorAtRank', () => {
  it('returns colors[rank] for in-range rank', () => {
    const palette = getChartPalette('rainbow');
    expect(colorAtRank(palette, 0)).toBe(palette.colors[0]);
    expect(colorAtRank(palette, 5)).toBe(palette.colors[5]);
  });

  it('wraps at the palette size', () => {
    const palette = getChartPalette('rainbow');
    expect(colorAtRank(palette, 6)).toBe(palette.colors[0]);
    expect(colorAtRank(palette, 13)).toBe(palette.colors[1]);
  });

  it('handles negative rank by wrapping into range', () => {
    const palette = getChartPalette('rainbow');
    expect(colorAtRank(palette, -1)).toBe(palette.colors[5]);
  });
});

describe('colorForCategory', () => {
  it('assigns by lexicographic rank of the unique names', () => {
    const palette = getChartPalette('coolVivid');
    const names = ['Salary', 'Dining', 'Groceries', 'Rent'];
    const sorted = ['Dining', 'Groceries', 'Rent', 'Salary'];
    sorted.forEach((name, rank) => {
      expect(colorForCategory(palette, name, names)).toBe(palette.colors[rank]);
    });
  });

  it('treats case-sensitively (matches default sort)', () => {
    const palette = getChartPalette('coolVivid');
    const names = ['banana', 'Apple'];
    expect(colorForCategory(palette, 'Apple', names)).toBe(palette.colors[0]);
    expect(colorForCategory(palette, 'banana', names)).toBe(palette.colors[1]);
  });

  it('deduplicates repeated names before ranking', () => {
    const palette = getChartPalette('coolVivid');
    const names = ['A', 'A', 'B', 'C', 'B'];
    expect(colorForCategory(palette, 'A', names)).toBe(palette.colors[0]);
    expect(colorForCategory(palette, 'B', names)).toBe(palette.colors[1]);
    expect(colorForCategory(palette, 'C', names)).toBe(palette.colors[2]);
  });

  it('wraps after the first six unique categories', () => {
    const palette = getChartPalette('coolVivid');
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    expect(colorForCategory(palette, 'g', names)).toBe(palette.colors[0]);
  });

  it('falls back to colors[0] for an unknown name', () => {
    const palette = getChartPalette('coolVivid');
    expect(colorForCategory(palette, 'missing', ['a', 'b'])).toBe(palette.colors[0]);
  });
});
