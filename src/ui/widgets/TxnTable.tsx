import { useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { ArrowDownRight, ArrowUpRight, Eye, EyeOff, Pencil, Search, Trash2 } from 'lucide-react';
import { useFinanceFilterStore } from '@/state/financeFilterStore';
import { EmptyState } from '@/ui/dashboard/EmptyState';
import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';
import { formatAmount, formatDate } from '@/format';
import { fuzzyMatch } from '@/util/fuzzyMatch';

export type TxnSortKey =
  | 'date'
  | 'description'
  | 'category'
  | 'account'
  | 'original_amount'
  | 'amount_in_main';
export type TxnSortDir = 'asc' | 'desc';

export interface TxnTableRow extends Transaction {
  readonly account_name: string;
  readonly amount_in_main: number | null;
}

export type PageSizeOption = 10 | 100 | 'custom';

export interface TxnTableProps {
  readonly rows: readonly TxnTableRow[];
  readonly mainCurrency: string;
  readonly transferStatus: ReadonlyMap<string, TransferStatus['kind']>;
  readonly ratePending: ReadonlySet<string>;
  readonly onRowClick?: (row: TxnTableRow) => void;
  readonly onRestore?: (row: TxnTableRow) => void;
  readonly onRetryFx?: (row: TxnTableRow) => void;
  readonly onBulkDelete?: (rows: readonly TxnTableRow[]) => void;
  readonly onBulkEdit?: (rows: readonly TxnTableRow[]) => void;
  readonly selectionResetToken?: number;
  readonly initialSelected?: ReadonlySet<string>;
  readonly initialPageSize?: 10 | 100;
}

const COLUMNS: ReadonlyArray<{ key: TxnSortKey; label: string; align?: 'right' }> = [
  { key: 'date', label: 'Date' },
  { key: 'account', label: 'Account' },
  { key: 'category', label: 'Category' },
  { key: 'description', label: 'Description' },
  { key: 'original_amount', label: 'Original', align: 'right' },
  { key: 'amount_in_main', label: 'Main', align: 'right' },
];

const DEFAULT_SORT: { key: TxnSortKey; dir: TxnSortDir } = { key: 'date', dir: 'desc' };
const DEFAULT_CUSTOM_SIZE = 25;

export function TxnTable(props: TxnTableProps) {
  const includeDeleted = useFinanceFilterStore((s) => s.includeDeleted);
  const setIncludeDeleted = useFinanceFilterStore((s) => s.setIncludeDeleted);
  const descriptionSearch = useFinanceFilterStore((s) => s.descriptionSearch);
  const setDescriptionSearch = useFinanceFilterStore((s) => s.setDescriptionSearch);

  const [sort, setSort] = useState<{ key: TxnSortKey; dir: TxnSortDir } | null>(DEFAULT_SORT);
  const [pageSizeOption, setPageSizeOption] = useState<PageSizeOption>(props.initialPageSize ?? 10);
  const [customSize, setCustomSize] = useState<number>(DEFAULT_CUSTOM_SIZE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() =>
    props.initialSelected ? new Set(props.initialSelected) : new Set(),
  );
  const [searchInput, setSearchInput] = useState<string>(descriptionSearch);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (searchInput !== descriptionSearch) setDescriptionSearch(searchInput);
    }, 150);
    return () => window.clearTimeout(handle);
  }, [searchInput, descriptionSearch, setDescriptionSearch]);

  const resetToken = props.selectionResetToken;
  useEffect(() => {
    if (resetToken === undefined) return;
    setSelected(new Set());
  }, [resetToken]);

  const effectivePageSize = useMemo(() => {
    if (pageSizeOption === 'custom') return Math.max(1, Math.floor(customSize) || 1);
    return pageSizeOption;
  }, [pageSizeOption, customSize]);

  const filtered = useMemo(() => {
    const q = descriptionSearch;
    const ranked: Array<{ row: TxnTableRow; score: number }> = [];
    for (const row of props.rows) {
      const m = fuzzyMatch(q, row.description);
      if (!m.matched) continue;
      ranked.push({ row, score: m.score });
    }
    const order = sort ?? DEFAULT_SORT;
    if (q.trim().length > 0) {
      ranked.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return cmp(a.row, b.row, order.key) * (order.dir === 'asc' ? 1 : -1);
      });
    } else {
      ranked.sort((a, b) => cmp(a.row, b.row, order.key) * (order.dir === 'asc' ? 1 : -1));
    }
    return ranked.map((r) => r.row);
  }, [props.rows, sort, descriptionSearch]);

  const [visibleCount, setVisibleCount] = useState<number>(effectivePageSize);

  useEffect(() => {
    setVisibleCount(effectivePageSize);
  }, [effectivePageSize, descriptionSearch, sort]);

  const visible = useMemo(
    () => filtered.slice(0, Math.min(visibleCount, filtered.length)),
    [filtered, visibleCount],
  );

  const sentinelRef = useRef<HTMLTableRowElement | null>(null);
  useEffect(() => {
    if (visible.length >= filtered.length) return;
    const node = sentinelRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisibleCount((n) => Math.min(n + effectivePageSize, filtered.length));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((n) => Math.min(n + effectivePageSize, filtered.length));
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible.length, filtered.length, effectivePageSize]);

  const cycleSort = (key: TxnSortKey) => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });
  };

  const handleRowKey = (e: KeyboardEvent<HTMLTableRowElement>, row: TxnTableRow) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      props.onRowClick?.(row);
    }
  };

  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleIds = useMemo(() => visible.map((r) => r.id), [visible]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someVisibleSelected = !allVisibleSelected && visibleIds.some((id) => selected.has(id));

  const toggleAllVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  const handleBulkDelete = () => {
    if (!props.onBulkDelete || selected.size === 0) return;
    const selectedRows = props.rows.filter((r) => selected.has(r.id));
    props.onBulkDelete(selectedRows);
    clearSelection();
  };

  const handleBulkEdit = () => {
    if (!props.onBulkEdit || selected.size === 0) return;
    const selectedRows = props.rows.filter((r) => selected.has(r.id));
    props.onBulkEdit(selectedRows);
  };

  const handlePageSizeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value;
    if (v === '10') setPageSizeOption(10);
    else if (v === '100') setPageSizeOption(100);
    else setPageSizeOption('custom');
  };

  const handleCustomSizeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const n = Number(e.target.value);
    if (Number.isFinite(n) && n > 0) setCustomSize(Math.floor(n));
  };

  return (
    <section className="jim-txn-table-section">
      <header className="jim-txn-toolbar">
        <h3 className="jim-txn-toolbar-title">Transactions ({filtered.length})</h3>
        <label className="jim-txn-search" aria-label="Fuzzy search description">
          <Search size={14} aria-hidden />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Fuzzy search description…"
          />
        </label>
        <div className="jim-txn-toolbar-actions">
          <label className="jim-page-size">
            <span className="jim-sr-only">Rows per page</span>
            <select
              value={pageSizeOption === 'custom' ? 'custom' : String(pageSizeOption)}
              onChange={handlePageSizeChange}
            >
              <option value="10">10 rows</option>
              <option value="100">100 rows</option>
              <option value="custom">Custom</option>
            </select>
            {pageSizeOption === 'custom' && (
              <input
                type="number"
                min={1}
                value={customSize}
                onChange={handleCustomSizeChange}
                className="jim-page-size-custom"
                aria-label="Custom rows per page"
              />
            )}
          </label>
          <button
            type="button"
            className="jim-icon-toggle"
            onClick={() => setIncludeDeleted(!includeDeleted)}
            aria-pressed={includeDeleted}
            title={includeDeleted ? 'Hide deleted rows' : 'Show deleted rows'}
          >
            {includeDeleted ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
            <span className="jim-sr-only">
              {includeDeleted ? 'Hide deleted rows' : 'Show deleted rows'}
            </span>
          </button>
        </div>
      </header>

      {selected.size > 0 && (
        <div className="jim-bulk-bar" role="region" aria-label="Bulk actions">
          <span className="jim-bulk-count">{selected.size} selected</span>
          <button type="button" className="jim-bulk-clear" onClick={clearSelection}>
            Clear
          </button>
          <div className="jim-bulk-spacer" />
          {props.onBulkEdit && (
            <button
              type="button"
              className="jim-bulk-edit"
              onClick={handleBulkEdit}
              aria-label={`Bulk edit ${selected.size} selected transactions`}
            >
              <Pencil size={14} aria-hidden /> Bulk edit
            </button>
          )}
          {props.onBulkDelete && (
            <button
              type="button"
              className="jim-bulk-delete"
              onClick={handleBulkDelete}
              aria-label={`Delete ${selected.size} selected transactions`}
            >
              <Trash2 size={14} aria-hidden /> Delete
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="No transactions for the current filters"
          hint="Adjust the date range, clear filters, or include deleted rows to see more."
        />
      ) : (
        <div className="jim-table-overflow jim-txn-table-scroll">
          <table className="jim-table jim-txn-table">
            <thead>
              <tr>
                <th className="jim-th jim-th-select">
                  <input
                    type="checkbox"
                    aria-label={allVisibleSelected ? 'Deselect all rows' : 'Select all rows'}
                    checked={allVisibleSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someVisibleSelected;
                    }}
                    onChange={toggleAllVisible}
                  />
                </th>
                <th className="jim-th jim-th-direction">
                  <span className="jim-sr-only">Type</span>
                </th>
                {COLUMNS.map((c) => {
                  const active = sort?.key === c.key ? sort.dir : null;
                  const ariaSort =
                    active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none';
                  return (
                    <th
                      key={c.key}
                      onClick={() => cycleSort(c.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          cycleSort(c.key);
                        }
                      }}
                      className={`jim-th${c.align === 'right' ? ' jim-th--right' : ''}`}
                      role="button"
                      tabIndex={0}
                      aria-sort={ariaSort}
                    >
                      {c.label}
                      {active && (
                        <span className="jim-sort-arrow" aria-hidden>
                          {active === 'asc' ? '▲' : '▼'}
                        </span>
                      )}
                    </th>
                  );
                })}
                <th>Status</th>
                <th>
                  <span className="jim-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const isDeleted = row.deleted_at !== null;
                const status = props.transferStatus.get(row.id);
                const pending = props.ratePending.has(row.id);
                const isIncome = row.original_amount > 0;
                const isSelected = selected.has(row.id);
                return (
                  <tr
                    key={row.id}
                    className={`jim-tr ${isDeleted ? 'jim-deleted' : ''}${isSelected ? ' jim-tr-selected' : ''}`}
                    onClick={() => props.onRowClick?.(row)}
                    onKeyDown={(e) => handleRowKey(e, row)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Transaction ${row.description} on ${row.date}`}
                    aria-selected={isSelected}
                  >
                    <td className="jim-cell-select" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(row.id)}
                        aria-label={`Select transaction ${row.description}`}
                      />
                    </td>
                    <td className="jim-direction-cell" aria-label={isIncome ? 'Income' : 'Expense'}>
                      {isIncome ? (
                        <ArrowUpRight size={14} className="jim-direction-income" aria-hidden />
                      ) : (
                        <ArrowDownRight size={14} className="jim-direction-expense" aria-hidden />
                      )}
                    </td>
                    <td>{formatDate(row.date, 'short')}</td>
                    <td>{row.account_name}</td>
                    <td>{row.category}</td>
                    <td className="jim-cell-desc">{row.description}</td>
                    <td className="jim-cell-num">
                      {formatAmount(row.original_amount, row.original_currency)}
                    </td>
                    <td className="jim-cell-num">
                      {row.amount_in_main !== null
                        ? formatAmount(row.amount_in_main, props.mainCurrency)
                        : '—'}
                    </td>
                    <td className="jim-cell-status">
                      {pending && <span className="jim-badge jim-badge-pending">rate pending</span>}
                      {status === 'orphan' && (
                        <span className="jim-badge jim-badge-orphan">orphan</span>
                      )}
                      {status === 'invalid' && (
                        <span className="jim-badge jim-badge-invalid">invalid transfer</span>
                      )}
                    </td>
                    <td className="jim-cell-actions">
                      <span className="jim-action-cluster">
                        {isDeleted && props.onRestore && (
                          <button
                            type="button"
                            className="jim-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              props.onRestore!(row);
                            }}
                          >
                            Restore
                          </button>
                        )}
                        {pending && props.onRetryFx && (
                          <button
                            type="button"
                            className="jim-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              props.onRetryFx!(row);
                            }}
                          >
                            Retry FX
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {visible.length < filtered.length && (
                <tr ref={sentinelRef} aria-hidden className="jim-txn-sentinel">
                  <td colSpan={COLUMNS.length + 4}>Loading more…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function cmp(a: TxnTableRow, b: TxnTableRow, key: TxnSortKey): number {
  switch (key) {
    case 'date':
      return a.date.localeCompare(b.date);
    case 'description':
      return a.description.localeCompare(b.description);
    case 'category':
      return a.category.localeCompare(b.category);
    case 'account':
      return a.account_name.localeCompare(b.account_name);
    case 'original_amount':
      return a.original_amount - b.original_amount;
    case 'amount_in_main':
      return (a.amount_in_main ?? 0) - (b.amount_in_main ?? 0);
  }
}
