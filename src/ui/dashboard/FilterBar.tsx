import { useEffect, useId, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Calendar, ChevronDown, Coins, Download, Filter, Plus, Wallet, X } from 'lucide-react';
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
  readonly onDownloadSample?: () => void;
  readonly onChangeMainCurrency?: (currency: string) => void;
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
      clearFilters: s.clearFilters,
    })),
  );

  const hasActiveFilters =
    accounts.length > 0 ||
    categories.length > 0 ||
    currencies.length > 0 ||
    includeDeleted ||
    dateRange.preset !== 'this-month';

  const disabled = props.disabled === true;
  const accountOptions = props.availableAccounts.map((a) => ({ value: a.id, label: a.name }));
  const currencyOptions = props.availableCurrencies.map((c) => ({ value: c, label: c }));
  const datePresetLabel = PRESETS.find((p) => p.value === dateRange.preset)?.label ?? 'This month';

  return (
    <header className="jim-filter-bar" aria-label="Filters">
      <div className="jim-filter-row">
        <DatePill
          label={datePresetLabel}
          preset={dateRange.preset}
          onChange={(preset) => setDateRange({ preset })}
          disabled={disabled}
        />

        {dateRange.preset === 'custom' && (
          <div className="jim-filter-custom-range">
            <input
              type="date"
              aria-label="From"
              value={dateRange.from ?? ''}
              onChange={(e) =>
                setDateRange({ preset: 'custom', from: e.target.value, to: dateRange.to })
              }
              disabled={disabled}
            />
            <span className="jim-filter-custom-range__sep" aria-hidden>
              –
            </span>
            <input
              type="date"
              aria-label="To"
              value={dateRange.to ?? ''}
              onChange={(e) =>
                setDateRange({ preset: 'custom', from: dateRange.from, to: e.target.value })
              }
              disabled={disabled}
            />
          </div>
        )}

        <MultiSelectPopover
          icon={<Wallet size={14} aria-hidden />}
          label="Accounts"
          allLabel={`All (${accountOptions.length})`}
          options={accountOptions}
          selected={accounts as readonly string[]}
          onChange={setAccounts}
          disabled={disabled || accountOptions.length === 0}
        />

        <MultiSelectPopover
          icon={<Coins size={14} aria-hidden />}
          label="Currencies"
          allLabel={`All (${currencyOptions.length})`}
          options={currencyOptions}
          selected={currencies as readonly string[]}
          onChange={setCurrencies}
          summarize={(sel) => sel.join(' · ')}
          disabled={disabled || currencyOptions.length === 0}
        />

        <span className="jim-filter-spacer" aria-hidden />

        {props.onChangeMainCurrency ? (
          <MainCurrencyPill
            current={props.mainCurrency}
            options={currencyOptions.map((o) => o.value)}
            onChange={props.onChangeMainCurrency}
            disabled={disabled}
          />
        ) : (
          <span
            className="jim-main-currency jim-badge"
            aria-label={`Main currency: ${props.mainCurrency}`}
          >
            Main · {props.mainCurrency}
          </span>
        )}

        <div className="jim-filter-actions">
          {props.onDownloadSample && (
            <button
              type="button"
              className="jim-download-sample jim-secondary"
              onClick={props.onDownloadSample}
              disabled={disabled}
              title="Download sample CSV"
            >
              <Download size={14} aria-hidden />
              <span>Sample CSV</span>
            </button>
          )}
          {props.onImportCsv && (
            <button
              type="button"
              className="jim-import-csv jim-primary"
              onClick={props.onImportCsv}
              disabled={disabled}
            >
              <Plus size={14} aria-hidden />
              <span>Import CSV</span>
            </button>
          )}
        </div>
      </div>

      {props.availableCategories.length > 0 && (
        <div className="jim-filter-chips" role="group" aria-label="Categories">
          <span className="jim-filter-chips__label">
            <Filter size={12} aria-hidden />
            Categories
            {categories.length > 0 && (
              <span className="jim-filter-chips__count">{categories.length}</span>
            )}
          </span>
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
                    ✕
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            className="jim-clear-filters jim-tertiary"
            onClick={() => clearFilters()}
            disabled={disabled || !hasActiveFilters}
            aria-label="Clear filters"
          >
            <X size={14} aria-hidden />
            <span>Clear filters</span>
          </button>
        </div>
      )}
    </header>
  );
}

interface MainCurrencyPillProps {
  readonly current: string;
  readonly options: readonly string[];
  readonly onChange: (currency: string) => void;
  readonly disabled: boolean;
}

function MainCurrencyPill(props: MainCurrencyPillProps) {
  const options = props.options.includes(props.current)
    ? props.options
    : [props.current, ...props.options];
  return (
    <label
      className={`jim-filter-pill jim-filter-pill--select ${props.disabled ? 'is-disabled' : ''}`}
      title="Main currency"
    >
      <Coins size={14} aria-hidden />
      <span className="jim-filter-pill__label">Main · {props.current}</span>
      <ChevronDown size={14} aria-hidden className="jim-filter-pill__caret" />
      <select
        aria-label="Main currency"
        value={props.current}
        onChange={(e) => props.onChange(e.target.value)}
        disabled={props.disabled}
      >
        {options.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  );
}

interface DatePillProps {
  readonly label: string;
  readonly preset: DateRangePreset;
  readonly onChange: (preset: DateRangePreset) => void;
  readonly disabled: boolean;
}

function DatePill(props: DatePillProps) {
  return (
    <label
      className={`jim-filter-pill jim-filter-pill--select ${props.disabled ? 'is-disabled' : ''}`}
    >
      <Calendar size={14} aria-hidden />
      <span className="jim-filter-pill__label">{props.label}</span>
      <ChevronDown size={14} aria-hidden className="jim-filter-pill__caret" />
      <select
        aria-label="Date range"
        value={props.preset}
        onChange={(e) => props.onChange(e.target.value as DateRangePreset)}
        disabled={props.disabled}
      >
        {PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface MultiSelectPopoverProps {
  readonly icon: React.ReactNode;
  readonly label: string;
  readonly allLabel: string;
  readonly options: ReadonlyArray<{ value: string; label: string }>;
  readonly selected: readonly string[];
  readonly onChange: (next: string[]) => void;
  readonly summarize?: (selectedLabels: string[]) => string;
  readonly disabled?: boolean;
}

function MultiSelectPopover(props: MultiSelectPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selectedSet = new Set(props.selected);
  const selectedLabels = props.options.filter((o) => selectedSet.has(o.value)).map((o) => o.label);
  const summary =
    selectedLabels.length === 0
      ? `${props.label}: ${props.allLabel}`
      : props.summarize
        ? props.summarize(selectedLabels)
        : selectedLabels.length === 1
          ? `${props.label}: ${selectedLabels[0]}`
          : `${props.label}: ${selectedLabels.length} of ${props.options.length}`;

  const toggle = (value: string) => {
    if (selectedSet.has(value)) {
      props.onChange(props.selected.filter((v) => v !== value));
    } else {
      props.onChange([...props.selected, value]);
    }
  };

  return (
    <div className="jim-filter-pill-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`jim-filter-pill ${selectedLabels.length > 0 ? 'jim-filter-pill--active' : ''}`}
        onClick={() => setOpen((v) => !v)}
        disabled={props.disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
      >
        {props.icon}
        <span className="jim-filter-pill__label">{summary}</span>
        {selectedLabels.length > 0 && (
          <span className="jim-filter-pill__count">{selectedLabels.length}</span>
        )}
        <ChevronDown size={14} aria-hidden className="jim-filter-pill__caret" />
      </button>
      {open && (
        <div className="jim-filter-popover" role="listbox" id={listId} aria-multiselectable="true">
          {props.options.length === 0 ? (
            <div className="jim-filter-popover__empty">No options</div>
          ) : (
            <>
              <ul className="jim-filter-popover__list">
                {props.options.map((opt) => {
                  const checked = selectedSet.has(opt.value);
                  return (
                    <li key={opt.value}>
                      <label className="jim-filter-popover__option">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(opt.value)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {props.selected.length > 0 && (
                <div className="jim-filter-popover__footer">
                  <button type="button" className="jim-tertiary" onClick={() => props.onChange([])}>
                    Clear
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
