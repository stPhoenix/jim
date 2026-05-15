import { create } from 'zustand';

export interface UiPrefsState {
  readonly categoriesPanelCollapsed: boolean;
  readonly transferSuggestionsCollapsed: boolean;
}

export interface UiPrefsActions {
  hydrate(prefs: UiPrefsState): void;
  setCategoriesPanelCollapsed(collapsed: boolean): void;
  toggleCategoriesPanelCollapsed(): void;
  setTransferSuggestionsCollapsed(collapsed: boolean): void;
  toggleTransferSuggestionsCollapsed(): void;
}

export type UiPrefsStore = UiPrefsState & UiPrefsActions;

export const DEFAULT_UI_PREFS: UiPrefsState = {
  categoriesPanelCollapsed: true,
  transferSuggestionsCollapsed: false,
};

export type UiPrefsPersistor = (next: UiPrefsState) => void;

let persistor: UiPrefsPersistor | null = null;

export function setUiPrefsPersistor(next: UiPrefsPersistor | null): void {
  persistor = next;
}

function snapshot(get: () => UiPrefsStore): UiPrefsState {
  const s = get();
  return {
    categoriesPanelCollapsed: s.categoriesPanelCollapsed,
    transferSuggestionsCollapsed: s.transferSuggestionsCollapsed,
  };
}

export const useUiPrefsStore = create<UiPrefsStore>((set, get) => ({
  ...DEFAULT_UI_PREFS,
  hydrate: (prefs) => set(prefs),
  setCategoriesPanelCollapsed: (categoriesPanelCollapsed) => {
    set({ categoriesPanelCollapsed });
    persistor?.(snapshot(get));
  },
  toggleCategoriesPanelCollapsed: () => {
    set((s) => ({ categoriesPanelCollapsed: !s.categoriesPanelCollapsed }));
    persistor?.(snapshot(get));
  },
  setTransferSuggestionsCollapsed: (transferSuggestionsCollapsed) => {
    set({ transferSuggestionsCollapsed });
    persistor?.(snapshot(get));
  },
  toggleTransferSuggestionsCollapsed: () => {
    set((s) => ({ transferSuggestionsCollapsed: !s.transferSuggestionsCollapsed }));
    persistor?.(snapshot(get));
  },
}));
