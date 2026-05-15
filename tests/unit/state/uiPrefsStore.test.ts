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
    useUiPrefsStore.getState().hydrate({ categoriesPanelCollapsed: false });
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
});
