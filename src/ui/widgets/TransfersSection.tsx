import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ArrowLeftRight, Eye, EyeOff, Search, Trash2 } from 'lucide-react';
import type { TransferRow } from '@/transfers/transferRows';
import { formatAmount, formatDate } from '@/format';
import { useFinanceFilterStore } from '@/state/financeFilterStore';
import { fuzzyMatch } from '@/util/fuzzyMatch';

export type TransferSortKey = 'date' | 'from' | 'to' | 'status' | 'description';

export type PageSizeOption = 10 | 100 | 'custom';

export interface TransfersSectionProps {
  readonly rows: readonly TransferRow[];
  readonly mainCurrency: string;
  readonly onRowClick?: (row: TransferRow) => void;
  readonly onBulkDelete?: (rows: readonly TransferRow[]) => void;
  readonly initialPageSize?: 10 | 100;
  readonly suggestedTransfersSlot?: ReactNode;
}

const STATUS_RANK: Record<string, number> = { paired: 0, orphan: 1, invalid: 2 };
const DEFAULT_CUSTOM_SIZE = 25;

export function TransfersSection(props: TransfersSectionProps) {
  const includeDeleted = useFinanceFilterStore((s) => s.includeDeleted);
  const setIncludeDeleted = useFinanceFilterStore((s) => s.setIncludeDeleted);
  const descriptionSearch = useFinanceFilterStore((s) => s.descriptionSearch);
  const setDescriptionSearch = useFinanceFilterStore((s) => s.setDescriptionSearch);

  const [sort, setSort] = useState<{ key: TransferSortKey; dir: 'asc' | 'desc' }>({
    key: 'date',
    dir: 'desc',
  });
  const [pageSizeOption, setPageSizeOption] = useState<PageSizeOption>(props.initialPageSize ?? 10);
  const [customSize, setCustomSize] = useState<number>(DEFAULT_CUSTOM_SIZE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [searchInput, setSearchInput] = useState<string>(descriptionSearch);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (searchInput !== descriptionSearch) setDescriptionSearch(searchInput);
    }, 150);
    return () => window.clearTimeout(handle);
  }, [searchInput, descriptionSearch, setDescriptionSearch]);

  const effectivePageSize = useMemo(() => {
    if (pageSizeOption === 'custom') return Math.max(1, Math.floor(customSize) || 1);
    return pageSizeOption;
  }, [pageSizeOption, customSize]);

  const filtered = useMemo(() => {
    const q = descriptionSearch;
    const ranked: Array<{ row: TransferRow; score: number }> = [];
    for (const row of props.rows) {
      const m = fuzzyMatch(q, row.description);
      if (!m.matched) continue;
      ranked.push({ row, score: m.score });
    }
    const sign = sort.dir === 'asc' ? 1 : -1;
    const byColumn = (a: TransferRow, b: TransferRow): number => {
      switch (sort.key) {
        case 'date':
          return a.date.localeCompare(b.date) * sign;
        case 'from':
          return (a.from_account_name ?? '').localeCompare(b.from_account_name ?? '') * sign;
        case 'to':
          return (a.to_account_name ?? '').localeCompare(b.to_account_name ?? '') * sign;
        case 'status':
          return (STATUS_RANK[a.status]! - STATUS_RANK[b.status]!) * sign;
        case 'description':
          return a.description.localeCompare(b.description) * sign;
      }
    };
    if (q.trim().length > 0) {
      ranked.sort((a, b) => (b.score !== a.score ? b.score - a.score : byColumn(a.row, b.row)));
    } else {
      ranked.sort((a, b) => byColumn(a.row, b.row));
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

  const cycle = (key: TransferSortKey) =>
    setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }));

  const visibleIds = useMemo(() => visible.map((r) => r.transfer_id), [visible]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someVisibleSelected = !allVisibleSelected && visibleIds.some((id) => selected.has(id));

  const toggleRow = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAllVisible = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });

  const clearSelection = () => setSelected(new Set());

  const handleBulkDelete = () => {
    if (!props.onBulkDelete || selected.size === 0) return;
    const selectedRows = props.rows.filter((r) => selected.has(r.transfer_id));
    props.onBulkDelete(selectedRows);
    clearSelection();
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

  const headerProps = (key: TransferSortKey) => ({
    onClick: () => cycle(key),
    onKeyDown: (e: KeyboardEvent<HTMLTableCellElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        cycle(key);
      }
    },
    role: 'button' as const,
    tabIndex: 0,
    'aria-sort':
      sort.key === key
        ? sort.dir === 'asc'
          ? ('ascending' as const)
          : ('descending' as const)
        : ('none' as const),
    className: 'jim-th',
  });

  return (
    <section className="jim-transfers-section">
      {props.suggestedTransfersSlot}
      <header className="jim-txn-toolbar">
        <h3 className="jim-txn-toolbar-title">Transfers ({filtered.length})</h3>
        <label className="jim-txn-search" aria-label="Fuzzy search transfer description">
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
          {props.onBulkDelete && (
            <button
              type="button"
              className="jim-bulk-delete"
              onClick={handleBulkDelete}
              aria-label={`Delete ${selected.size} selected transfer pairs`}
            >
              <Trash2 size={14} aria-hidden /> Delete
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="jim-empty-hint">No transfers in current range.</p>
      ) : (
        <div className="jim-table-overflow jim-transfers-scroll">
          <table className="jim-table jim-transfers-table">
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
                <th {...headerProps('date')}>Date</th>
                <th {...headerProps('description')}>Description</th>
                <th {...headerProps('from')}>From</th>
                <th {...headerProps('to')}>To</th>
                <th>Original</th>
                <th>Main</th>
                <th {...headerProps('status')}>Status</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const isSelected = selected.has(row.transfer_id);
                const isPaired = row.status === 'paired';
                const isDeleted = row.deleted;
                return (
                  <tr
                    key={row.transfer_id}
                    className={`jim-tr jim-transfer-${row.status}${isSelected ? ' jim-tr-selected' : ''}${isDeleted ? ' jim-deleted' : ''}`}
                    onClick={() => isPaired && props.onRowClick?.(row)}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && isPaired) {
                        e.preventDefault();
                        props.onRowClick?.(row);
                      }
                    }}
                    role={isPaired ? 'button' : undefined}
                    tabIndex={isPaired ? 0 : -1}
                    aria-label={`Transfer on ${row.date} (${row.status})`}
                    aria-selected={isSelected}
                  >
                    <td className="jim-cell-select" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(row.transfer_id)}
                        aria-label={`Select transfer ${row.transfer_id}`}
                      />
                    </td>
                    <td className="jim-direction-cell" aria-label="Transfer">
                      <ArrowLeftRight size={14} className="jim-direction-transfer" aria-hidden />
                    </td>
                    <td>{formatDate(row.date, 'short')}</td>
                    <td className="jim-cell-desc">{row.description}</td>
                    <td>{row.from_account_name ?? '—'}</td>
                    <td>{row.to_account_name ?? '—'}</td>
                    <td className="jim-cell-num">
                      {formatAmount(row.original_amount, row.original_currency)}
                    </td>
                    <td className="jim-cell-num">
                      {row.amount_in_main !== null
                        ? formatAmount(row.amount_in_main, props.mainCurrency)
                        : '—'}
                    </td>
                    <td>
                      <span className={`jim-badge jim-badge-${row.status}`}>{row.status}</span>
                      {row.invalid_reasons && (
                        <span className="jim-badge-reasons">
                          {' '}
                          ({row.invalid_reasons.join(', ')})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visible.length < filtered.length && (
                <tr ref={sentinelRef} aria-hidden className="jim-txn-sentinel">
                  <td colSpan={9}>Loading more…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
