import { create } from 'zustand';

export interface UiPrefsState {
  readonly categoriesPanelCollapsed: boolean;
}

export interface UiPrefsActions {
  hydrate(prefs: UiPrefsState): void;
  setCategoriesPanelCollapsed(collapsed: boolean): void;
  toggleCategoriesPanelCollapsed(): void;
}

export type UiPrefsStore = UiPrefsState & UiPrefsActions;

export const DEFAULT_UI_PREFS: UiPrefsState = {
  categoriesPanelCollapsed: false,
};

export type UiPrefsPersistor = (next: UiPrefsState) => void;

let persistor: UiPrefsPersistor | null = null;

export function setUiPrefsPersistor(next: UiPrefsPersistor | null): void {
  persistor = next;
}

export const useUiPrefsStore = create<UiPrefsStore>((set, get) => ({
  ...DEFAULT_UI_PREFS,
  hydrate: (prefs) => set(prefs),
  setCategoriesPanelCollapsed: (categoriesPanelCollapsed) => {
    set({ categoriesPanelCollapsed });
    persistor?.({ categoriesPanelCollapsed: get().categoriesPanelCollapsed });
  },
  toggleCategoriesPanelCollapsed: () => {
    set((s) => ({ categoriesPanelCollapsed: !s.categoriesPanelCollapsed }));
    persistor?.({ categoriesPanelCollapsed: get().categoriesPanelCollapsed });
  },
}));
