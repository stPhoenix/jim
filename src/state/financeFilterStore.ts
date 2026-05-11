import { create } from 'zustand';
import type { DateRange } from '@/state/dateRange';

export type TxnDirection = 'all' | 'expense' | 'income';

export interface FinanceFilterState {
  readonly dateRange: DateRange;
  readonly categories: readonly string[];
  readonly accounts: readonly string[];
  readonly currencies: readonly string[];
  readonly includeDeleted: boolean;
  readonly direction: TxnDirection;
  readonly descriptionSearch: string;
}

export interface FinanceFilterActions {
  setDateRange(range: DateRange): void;
  toggleCategory(category: string): void;
  setAccounts(accounts: readonly string[]): void;
  setCurrencies(currencies: readonly string[]): void;
  setIncludeDeleted(include: boolean): void;
  setDirection(direction: TxnDirection): void;
  toggleDirection(direction: 'expense' | 'income'): void;
  setDescriptionSearch(query: string): void;
  clearFilters(): void;
}

export type FinanceFilterStore = FinanceFilterState & FinanceFilterActions;

export const DEFAULT_FILTER_STATE: FinanceFilterState = {
  dateRange: { preset: 'last-12-months' },
  categories: [],
  accounts: [],
  currencies: [],
  includeDeleted: false,
  direction: 'all',
  descriptionSearch: '',
};

export const useFinanceFilterStore = create<FinanceFilterStore>((set) => ({
  ...DEFAULT_FILTER_STATE,
  setDateRange: (dateRange) => set({ dateRange }),
  toggleCategory: (category) =>
    set((s) => ({
      categories: s.categories.includes(category)
        ? s.categories.filter((c) => c !== category)
        : [...s.categories, category],
    })),
  setAccounts: (accounts) => set({ accounts }),
  setCurrencies: (currencies) => set({ currencies }),
  setIncludeDeleted: (includeDeleted) => set({ includeDeleted }),
  setDirection: (direction) => set({ direction }),
  toggleDirection: (direction) =>
    set((s) => ({ direction: s.direction === direction ? 'all' : direction })),
  setDescriptionSearch: (descriptionSearch) => set({ descriptionSearch }),
  clearFilters: () => set({ ...DEFAULT_FILTER_STATE }),
}));
