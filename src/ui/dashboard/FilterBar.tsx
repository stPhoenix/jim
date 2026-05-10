import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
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
  readonly disabled?: boolean;
}

export function FilterBar(props: FilterBarProps) {
  const {
    dateRange,
    categories,
    accounts,
    currencies,
    includeDeleted,
    setDateRange,
    toggleCategory,
    setAccounts,
    setCurrencies,
    setIncludeDeleted,
    clearFilters,
  } = useFinanceFilterStore(
    useShallow((s) => ({
      dateRange: s.dateRange,
      categories: s.categories,
      accounts: s.accounts,
      currencies: s.currencies,
      includeDeleted: s.includeDeleted,
      setDateRange: s.setDateRange,
      toggleCategory: s.toggleCategory,
      setAccounts: s.setAccounts,
      setCurrencies: s.setCurrencies,
      setIncludeDeleted: s.setIncludeDeleted,
      clearFilters: s.clearFilters,
    })),
  );

  const accountById = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of props.availableAccounts) m.set(a.id, a.name);
    return m;
  }, [props.availableAccounts]);

  const hasActiveFilters =
    accounts.length > 0 ||
    categories.length > 0 ||
    currencies.length > 0 ||
    includeDeleted ||
    dateRange.preset !== 'this-month';

  const disabled = props.disabled === true;
  const clearVariant = hasActiveFilters ? 'jim-secondary' : 'jim-tertiary';

  return (
    <header className="jim-filter-bar" aria-label="Filters">
      <div className="jim-filter-row">
        <label className="jim-filter-field">
          <span>Date</span>
          <select
            value={dateRange.preset}
            onChange={(e) => setDateRange({ preset: e.target.value as DateRangePreset })}
            disabled={disabled}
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
                disabled={disabled}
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
                disabled={disabled}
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
            disabled={disabled}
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
            disabled={disabled}
          >
            {props.availableCurrencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="jim-filter-field jim-filter-field--inline">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
            disabled={disabled}
          />
          <span>Show deleted</span>
        </label>

        <div className="jim-filter-actions">
          <button
            type="button"
            className={`jim-clear-filters ${clearVariant}`}
            onClick={() => clearFilters()}
            disabled={disabled || !hasActiveFilters}
            aria-label="Clear filters"
          >
            Clear
          </button>

          {props.onImportCsv && (
            <button
              type="button"
              className="jim-import-csv jim-primary"
              onClick={props.onImportCsv}
              disabled={disabled}
            >
              Import CSV
            </button>
          )}
        </div>

        <span
          className="jim-main-currency jim-badge"
          aria-label={`Main currency: ${props.mainCurrency}`}
        >
          Main: {props.mainCurrency}
        </span>
      </div>

      {props.availableCategories.length > 0 && (
        <div className="jim-filter-chips" role="group" aria-label="Categories">
          {props.availableCategories.map((c) => {
            const active = categories.includes(c);
            return (
              <button
                key={c}
                type="button"
                className={`jim-chip ${active ? 'jim-chip-active' : ''}`}
                onClick={() => toggleCategory(c)}
                disabled={disabled}
                aria-pressed={active}
              >
                {c}
                {active && (
                  <span className="jim-chip-x" aria-hidden>
                    {' '}
                    ✕
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {accounts.length > 0 && (
        <div className="jim-filter-chips" role="group" aria-label="Active account filters">
          {accounts.map((id) => (
            <span
              key={id}
              className="jim-chip jim-chip-active"
              aria-label={`Account: ${accountById.get(id) ?? id}`}
            >
              {accountById.get(id) ?? id}
            </span>
          ))}
        </div>
      )}
    </header>
  );
}
