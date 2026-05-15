import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SUGGESTION_SETTINGS,
  SUGGESTION_WINDOW_DEFAULT,
  setSuggestionSettingsPersistor,
  suggestionWindowSchema,
  useSuggestionSettingsStore,
} from '@/state/suggestionSettingsStore';

beforeEach(() => {
  useSuggestionSettingsStore.getState().hydrate(DEFAULT_SUGGESTION_SETTINGS);
});

afterEach(() => {
  setSuggestionSettingsPersistor(null);
});

describe('suggestionSettingsStore', () => {
  it('defaults to a 5-day window', () => {
    expect(useSuggestionSettingsStore.getState().transferSuggestionWindowDays).toBe(
      SUGGESTION_WINDOW_DEFAULT,
    );
  });

  it('hydrates persisted values', () => {
    useSuggestionSettingsStore.getState().hydrate({ transferSuggestionWindowDays: 12 });
    expect(useSuggestionSettingsStore.getState().transferSuggestionWindowDays).toBe(12);
  });

  it('persists via the registered persistor on valid set', () => {
    const persistor = vi.fn();
    setSuggestionSettingsPersistor(persistor);

    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(10);

    expect(useSuggestionSettingsStore.getState().transferSuggestionWindowDays).toBe(10);
    expect(persistor).toHaveBeenCalledWith({ transferSuggestionWindowDays: 10 });
  });

  it('clamps via schema: rejects 31, -1, 3.5, NaN — no state change, no persistor call', () => {
    const persistor = vi.fn();
    setSuggestionSettingsPersistor(persistor);
    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(5);
    persistor.mockClear();

    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(31);
    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(-1);
    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(3.5);
    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(Number.NaN);

    expect(useSuggestionSettingsStore.getState().transferSuggestionWindowDays).toBe(5);
    expect(persistor).not.toHaveBeenCalled();
  });

  it('accepts boundary values 0 and 30', () => {
    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(0);
    expect(useSuggestionSettingsStore.getState().transferSuggestionWindowDays).toBe(0);
    useSuggestionSettingsStore.getState().setTransferSuggestionWindowDays(30);
    expect(useSuggestionSettingsStore.getState().transferSuggestionWindowDays).toBe(30);
  });
});

describe('suggestionWindowSchema', () => {
  it('coerces string inputs', () => {
    const result = suggestionWindowSchema.safeParse('7');
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe(7);
  });

  it('rejects 3.5 as non-integer', () => {
    expect(suggestionWindowSchema.safeParse('3.5').success).toBe(false);
  });

  it('coerces empty string to 0 (disabled)', () => {
    const result = suggestionWindowSchema.safeParse('');
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe(0);
  });

  it('rejects "abc"', () => {
    expect(suggestionWindowSchema.safeParse('abc').success).toBe(false);
  });

  it('rejects 31 and -1', () => {
    expect(suggestionWindowSchema.safeParse(31).success).toBe(false);
    expect(suggestionWindowSchema.safeParse(-1).success).toBe(false);
  });
});
