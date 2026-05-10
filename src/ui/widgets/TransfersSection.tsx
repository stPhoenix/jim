import { useMemo, useState } from 'react';
import type { TransferRow } from '@/transfers/transferRows';
import { formatAmount, formatDate } from '@/format';

export type TransferSortKey = 'date' | 'from' | 'to' | 'status';

export interface TransfersSectionProps {
  readonly rows: readonly TransferRow[];
  readonly mainCurrency: string;
  readonly onRowClick?: (row: TransferRow) => void;
}

const STATUS_RANK: Record<string, number> = { paired: 0, orphan: 1, invalid: 2 };

export function TransfersSection(props: TransfersSectionProps) {
  const [sort, setSort] = useState<{ key: TransferSortKey; dir: 'asc' | 'desc' }>({
    key: 'date',
    dir: 'desc',
  });

  const sorted = useMemo(() => {
    const list = props.rows.slice();
    list.sort((a, b) => {
      const sign = sort.dir === 'asc' ? 1 : -1;
      switch (sort.key) {
        case 'date':
          return a.date.localeCompare(b.date) * sign;
        case 'from':
          return (a.from_account_name ?? '').localeCompare(b.from_account_name ?? '') * sign;
        case 'to':
          return (a.to_account_name ?? '').localeCompare(b.to_account_name ?? '') * sign;
        case 'status':
          return (STATUS_RANK[a.status]! - STATUS_RANK[b.status]!) * sign;
      }
    });
    return list;
  }, [props.rows, sort]);

  if (props.rows.length === 0) {
    return (
      <section className="jim-transfers-section">
        <h3>Transfers</h3>
        <p className="jim-empty-hint">No transfers in current range.</p>
      </section>
    );
  }

  const cycle = (key: TransferSortKey) =>
    setSort((prev) => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }));

  return (
    <section className="jim-transfers-section">
      <header className="jim-transfers-header">
        <h3>Transfers ({sorted.length})</h3>
      </header>
      <div className="jim-transfers-scroll">
        <table className="jim-transfers-table">
          <thead>
            <tr>
              <th onClick={() => cycle('date')} role="button">
                Date
              </th>
              <th onClick={() => cycle('from')} role="button">
                From
              </th>
              <th onClick={() => cycle('to')} role="button">
                To
              </th>
              <th>Original</th>
              <th>Main</th>
              <th onClick={() => cycle('status')} role="button">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr
                key={row.transfer_id}
                className={`jim-tr jim-transfer-${row.status}`}
                onClick={() => row.status === 'paired' && props.onRowClick?.(row)}
              >
                <td>{formatDate(row.date, 'short')}</td>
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
                    <span className="jim-badge-reasons"> ({row.invalid_reasons.join(', ')})</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
