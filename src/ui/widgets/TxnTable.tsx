import { useMemo, useState, type KeyboardEvent } from 'react';
import { useFinanceFilterStore } from '@/state/financeFilterStore';
import { EmptyState } from '@/ui/dashboard/EmptyState';
import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';
import { formatAmount, formatDate } from '@/format';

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

export interface TxnTableProps {
  readonly rows: readonly TxnTableRow[];
  readonly mainCurrency: string;
  readonly transferStatus: ReadonlyMap<string, TransferStatus['kind']>;
  readonly ratePending: ReadonlySet<string>;
  readonly onRowClick?: (row: TxnTableRow) => void;
  readonly onRestore?: (row: TxnTableRow) => void;
  readonly onRetryFx?: (row: TxnTableRow) => void;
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

export function TxnTable(props: TxnTableProps) {
  const includeDeleted = useFinanceFilterStore((s) => s.includeDeleted);
  const setIncludeDeleted = useFinanceFilterStore((s) => s.setIncludeDeleted);
  const [sort, setSort] = useState<{ key: TxnSortKey; dir: TxnSortDir } | null>(DEFAULT_SORT);

  const sorted = useMemo(() => {
    const list = props.rows.slice();
    const order = sort ?? DEFAULT_SORT;
    list.sort((a, b) => cmp(a, b, order.key) * (order.dir === 'asc' ? 1 : -1));
    return list;
  }, [props.rows, sort]);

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

  return (
    <section className="jim-txn-table-section">
      <header className="jim-txn-table-header">
        <h3>Transactions ({sorted.length})</h3>
        <label className="jim-show-deleted">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
          />
          Show deleted
        </label>
      </header>
      {sorted.length === 0 ? (
        <EmptyState
          title="No transactions for the current filters"
          hint="Adjust the date range, clear filters, or include deleted rows to see more."
        />
      ) : (
        <div className="jim-table-overflow jim-txn-table-scroll">
          <table className="jim-table jim-txn-table">
            <thead>
              <tr>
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
              {sorted.map((row) => {
                const isDeleted = row.deleted_at !== null;
                const status = props.transferStatus.get(row.id);
                const pending = props.ratePending.has(row.id);
                return (
                  <tr
                    key={row.id}
                    className={`jim-tr ${isDeleted ? 'jim-deleted' : ''}`}
                    onClick={() => props.onRowClick?.(row)}
                    onKeyDown={(e) => handleRowKey(e, row)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Transaction ${row.description} on ${row.date}`}
                  >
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
