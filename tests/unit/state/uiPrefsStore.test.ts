import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_UI_PREFS, setUiPrefsPersistor, useUiPrefsStore } from '@/state/uiPrefsStore';

afterEach(() => {
  setUiPrefsPersistor(null);
  useUiPrefsStore.getState().hydrate(DEFAULT_UI_PREFS);
});

describe('uiPrefsStore', () => {
  it('starts with default categoriesPanelCollapsed = true', () => {
    expect(useUiPrefsStore.getState().categoriesPanelCollapsed).toBe(true);
  });

  it('hydrate() seeds value from persisted state', () => {
    useUiPrefsStore.getState().hydrate({
      categoriesPanelCollapsed: false,
      transferSuggestionsCollapsed: false,
    });
    expect(useUiPrefsStore.getState().categoriesPanelCollapsed).toBe(false);
  });

  it('toggle flips the flag', () => {
    useUiPrefsStore.getState().toggleCategoriesPanelCollapsed();
    expect(useUiPrefsStore.getState().categoriesPanelCollapsed).toBe(false);
    useUiPrefsStore.getState().toggleCategoriesPanelCollapsed();
    expect(useUiPrefsStore.getState().categoriesPanelCollapsed).toBe(true);
  });

  it('persistor receives next state on mutation', () => {
    const calls: boolean[] = [];
    setUiPrefsPersistor((next) => calls.push(next.categoriesPanelCollapsed));
    useUiPrefsStore.getState().setCategoriesPanelCollapsed(false);
    useUiPrefsStore.getState().toggleCategoriesPanelCollapsed();
    expect(calls).toEqual([false, true]);
  });

  it('clearing persistor stops further notifications', () => {
    const calls: boolean[] = [];
    setUiPrefsPersistor((next) => calls.push(next.categoriesPanelCollapsed));
    useUiPrefsStore.getState().setCategoriesPanelCollapsed(false);
    setUiPrefsPersistor(null);
    useUiPrefsStore.getState().setCategoriesPanelCollapsed(true);
    expect(calls).toEqual([false]);
  });

  it('starts with transferSuggestionsCollapsed = false by default', () => {
    expect(useUiPrefsStore.getState().transferSuggestionsCollapsed).toBe(false);
  });

  it('toggleTransferSuggestionsCollapsed flips the flag and notifies persistor', () => {
    const calls: boolean[] = [];
    setUiPrefsPersistor((next) => calls.push(next.transferSuggestionsCollapsed));
    useUiPrefsStore.getState().toggleTransferSuggestionsCollapsed();
    expect(useUiPrefsStore.getState().transferSuggestionsCollapsed).toBe(true);
    useUiPrefsStore.getState().setTransferSuggestionsCollapsed(false);
    expect(calls).toEqual([true, false]);
  });

  it('persistor snapshot carries both panel flags', () => {
    let last: { categoriesPanelCollapsed: boolean; transferSuggestionsCollapsed: boolean } | null =
      null;
    setUiPrefsPersistor((next) => {
      last = {
        categoriesPanelCollapsed: next.categoriesPanelCollapsed,
        transferSuggestionsCollapsed: next.transferSuggestionsCollapsed,
      };
    });
    useUiPrefsStore.getState().setCategoriesPanelCollapsed(false);
    expect(last).toEqual({ categoriesPanelCollapsed: false, transferSuggestionsCollapsed: false });
    useUiPrefsStore.getState().setTransferSuggestionsCollapsed(true);
    expect(last).toEqual({ categoriesPanelCollapsed: false, transferSuggestionsCollapsed: true });
  });
});
