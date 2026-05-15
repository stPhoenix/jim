import { create } from 'zustand';
import { z } from 'zod';

export const SUGGESTION_WINDOW_MIN = 0;
export const SUGGESTION_WINDOW_MAX = 30;
export const SUGGESTION_WINDOW_DEFAULT = 5;

export const suggestionWindowSchema = z.coerce
  .number()
  .int()
  .min(SUGGESTION_WINDOW_MIN)
  .max(SUGGESTION_WINDOW_MAX);

export interface SuggestionSettingsState {
  readonly transferSuggestionWindowDays: number;
}

export interface SuggestionSettingsActions {
  hydrate(state: SuggestionSettingsState): void;
  setTransferSuggestionWindowDays(days: number): void;
}

export type SuggestionSettingsStore = SuggestionSettingsState & SuggestionSettingsActions;

export const DEFAULT_SUGGESTION_SETTINGS: SuggestionSettingsState = {
  transferSuggestionWindowDays: SUGGESTION_WINDOW_DEFAULT,
};

export type SuggestionSettingsPersistor = (next: SuggestionSettingsState) => void;

let persistor: SuggestionSettingsPersistor | null = null;

export function setSuggestionSettingsPersistor(next: SuggestionSettingsPersistor | null): void {
  persistor = next;
}

export const useSuggestionSettingsStore = create<SuggestionSettingsStore>((set, get) => ({
  ...DEFAULT_SUGGESTION_SETTINGS,
  hydrate: (state) => set(state),
  setTransferSuggestionWindowDays: (days) => {
    const parsed = suggestionWindowSchema.safeParse(days);
    if (!parsed.success) return;
    set({ transferSuggestionWindowDays: parsed.data });
    persistor?.({ transferSuggestionWindowDays: get().transferSuggestionWindowDays });
  },
}));
