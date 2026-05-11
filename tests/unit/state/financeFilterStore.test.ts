import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FILTER_STATE, useFinanceFilterStore } from '@/state/financeFilterStore';

describe('useFinanceFilterStore', () => {
  beforeEach(() => {
    useFinanceFilterStore.setState({ ...DEFAULT_FILTER_STATE });
  });

  it('AC1 — default state matches documented defaults', () => {
    const s = useFinanceFilterStore.getState();
    expect(s.dateRange).toEqual({ preset: 'last-12-months' });
    expect(s.categories).toEqual([]);
    expect(s.accounts).toEqual([]);
    expect(s.currencies).toEqual([]);
    expect(s.includeDeleted).toBe(false);
    expect(s.direction).toBe('all');
    expect(s.descriptionSearch).toBe('');
  });

  it('AC2 — toggleCategory adds then removes', () => {
    const { toggleCategory } = useFinanceFilterStore.getState();
    toggleCategory('Groceries');
    expect(useFinanceFilterStore.getState().categories).toEqual(['Groceries']);
    toggleCategory('Groceries');
    expect(useFinanceFilterStore.getState().categories).toEqual([]);
  });

  it('AC3 — setDateRange records preset (resolver runs at consumer side with fixed clock)', () => {
    useFinanceFilterStore.getState().setDateRange({ preset: 'this-month' });
    expect(useFinanceFilterStore.getState().dateRange).toEqual({ preset: 'this-month' });
  });

  it('AC4 — clearFilters resets all fields atomically', () => {
    const s = useFinanceFilterStore.getState();
    s.setDateRange({ preset: 'this-month' });
    s.toggleCategory('Rent');
    s.setAccounts(['acct-1']);
    s.setCurrencies(['EUR']);
    s.setIncludeDeleted(true);
    s.setDirection('expense');
    s.setDescriptionSearch('coffee');

    s.clearFilters();

    const after = useFinanceFilterStore.getState();
    expect(after.dateRange).toEqual(DEFAULT_FILTER_STATE.dateRange);
    expect(after.categories).toEqual([]);
    expect(after.accounts).toEqual([]);
    expect(after.currencies).toEqual([]);
    expect(after.includeDeleted).toBe(false);
    expect(after.direction).toBe('all');
    expect(after.descriptionSearch).toBe('');
  });

  it('toggleDirection — sets when off, switches between, clears on same', () => {
    const s = useFinanceFilterStore.getState();
    s.toggleDirection('expense');
    expect(useFinanceFilterStore.getState().direction).toBe('expense');
    s.toggleDirection('income');
    expect(useFinanceFilterStore.getState().direction).toBe('income');
    s.toggleDirection('income');
    expect(useFinanceFilterStore.getState().direction).toBe('all');
  });

  it('setDescriptionSearch — stores query verbatim', () => {
    useFinanceFilterStore.getState().setDescriptionSearch('  grc  ');
    expect(useFinanceFilterStore.getState().descriptionSearch).toBe('  grc  ');
  });

  it('setAccounts/setCurrencies/setIncludeDeleted update independently', () => {
    const s = useFinanceFilterStore.getState();
    s.setAccounts(['a']);
    s.setCurrencies(['EUR']);
    s.setIncludeDeleted(true);
    const after = useFinanceFilterStore.getState();
    expect(after.accounts).toEqual(['a']);
    expect(after.currencies).toEqual(['EUR']);
    expect(after.includeDeleted).toBe(true);
  });
});
