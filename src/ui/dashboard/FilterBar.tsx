import { useMemo } from 'react';
import { useFinanceFilterStore } from '@/state/financeFilterStore';
import type { DateRangePreset } from '@/state/dateRange';

const PRESETS: ReadonlyArray<{ value: DateRangePreset; label: string }> = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'ytd', label: 'YTD' },
  { value: 'last-12-months', label: 'Last 12 months' },
  { value: 'all-time', label: 'All time' },
  { value: 'custom', label: 'Custom…' },
];

export interface FilterBarProps {
  readonly availableAccounts: ReadonlyArray<{ id: string; name: string }>;
  readonly availableCategories: readonly string[];
  readonly availableCurrencies: readonly string[];
  readonly mainCurrency: string;
  readonly onImportCsv?: () => void;
}

export function FilterBar(props: FilterBarProps) {
  const dateRange = useFinanceFilterStore((s) => s.dateRange);
  const categories = useFinanceFilterStore((s) => s.categories);
  const accounts = useFinanceFilterStore((s) => s.accounts);
  const currencies = useFinanceFilterStore((s) => s.currencies);
  const includeDeleted = useFinanceFilterStore((s) => s.includeDeleted);
  const setDateRange = useFinanceFilterStore((s) => s.setDateRange);
  const toggleCategory = useFinanceFilterStore((s) => s.toggleCategory);
  const setAccounts = useFinanceFilterStore((s) => s.setAccounts);
  const setCurrencies = useFinanceFilterStore((s) => s.setCurrencies);
  const setIncludeDeleted = useFinanceFilterStore((s) => s.setIncludeDeleted);
  const clearFilters = useFinanceFilterStore((s) => s.clearFilters);

  const accountById = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of props.availableAccounts) m.set(a.id, a.name);
    return m;
  }, [props.availableAccounts]);

  return (
    <header className="jim-filter-bar">
      <div className="jim-filter-row">
        <label className="jim-filter-field">
          <span>Date</span>
          <select
            value={dateRange.preset}
            onChange={(e) => setDateRange({ preset: e.target.value as DateRangePreset })}
          >
            {PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        {dateRange.preset === 'custom' && (
          <>
            <label className="jim-filter-field">
              <span>From</span>
              <input
                type="date"
                value={dateRange.from ?? ''}
                onChange={(e) =>
                  setDateRange({ preset: 'custom', from: e.target.value, to: dateRange.to })
                }
              />
            </label>
            <label className="jim-filter-field">
              <span>To</span>
              <input
                type="date"
                value={dateRange.to ?? ''}
                onChange={(e) =>
                  setDateRange({ preset: 'custom', from: dateRange.from, to: e.target.value })
                }
              />
            </label>
          </>
        )}

        <label className="jim-filter-field jim-filter-field-grow">
          <span>Accounts</span>
          <select
            multiple
            value={accounts as string[]}
            onChange={(e) => setAccounts(Array.from(e.target.selectedOptions).map((o) => o.value))}
          >
            {props.availableAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>

        <label className="jim-filter-field jim-filter-field-grow">
          <span>Currencies</span>
          <select
            multiple
            value={currencies as string[]}
            onChange={(e) =>
              setCurrencies(Array.from(e.target.selectedOptions).map((o) => o.value))
            }
          >
            {props.availableCurrencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="jim-filter-field">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
          />
          <span>Show deleted</span>
        </label>

        <button type="button" className="jim-clear-filters" onClick={() => clearFilters()}>
          Clear
        </button>

        {props.onImportCsv && (
          <button type="button" className="jim-import-csv" onClick={props.onImportCsv}>
            Import CSV
          </button>
        )}

        <span className="jim-main-currency">Main: {props.mainCurrency}</span>
      </div>

      {(categories.length > 0 || props.availableCategories.length > 0) && (
        <div className="jim-filter-chips">
          {props.availableCategories.map((c) => (
            <button
              key={c}
              type="button"
              className={`jim-chip ${categories.includes(c) ? 'jim-chip-active' : ''}`}
              onClick={() => toggleCategory(c)}
            >
              {c}
              {categories.includes(c) && <span className="jim-chip-x"> ✕</span>}
            </button>
          ))}
        </div>
      )}

      {accounts.length > 0 && (
        <div className="jim-filter-chips">
          {accounts.map((id) => (
            <span key={id} className="jim-chip jim-chip-active">
              {accountById.get(id) ?? id}
            </span>
          ))}
        </div>
      )}
    </header>
  );
}
