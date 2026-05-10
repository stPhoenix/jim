import { useEffect, useState } from 'react';
import type { FinanceDb } from '@/db/financeDb';
import type { FxConverter, RateResult } from '@/fx/convert';
import { listCachedRates } from '@/fx/listCachedRates';
import type { CachedRate } from '@/fx/cacheTypes';

export interface FxInspectorPanelProps {
  readonly db: FinanceDb;
  readonly converter: FxConverter;
}

interface LookupForm {
  amount: number;
  from: string;
  to: string;
  date: string;
}

interface LookupResult {
  readonly amount: number;
  readonly from: string;
  readonly to: string;
  readonly date: string;
  readonly result: RateResult;
  readonly source: 'cache-hit' | 'fetched' | 'pending';
}

export function FxInspectorPanel({ db, converter }: FxInspectorPanelProps) {
  const [filters, setFilters] = useState({ base: '', quote: '', dateFrom: '', dateTo: '' });
  const [rows, setRows] = useState<readonly CachedRate[]>([]);
  const [lookup, setLookup] = useState<LookupForm>({
    amount: 100,
    from: 'USD',
    to: 'EUR',
    date: new Date().toISOString().slice(0, 10),
  });
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRows(
      listCachedRates(db, {
        ...(filters.base ? { base: filters.base } : {}),
        ...(filters.quote ? { quote: filters.quote } : {}),
        ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
        ...(filters.dateTo ? { dateTo: filters.dateTo } : {}),
      }),
    );
  }, [db, filters]);

  const runLookup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await converter.convert(lookup.amount, lookup.from, lookup.to, lookup.date);
      const source: LookupResult['source'] =
        r.kind === 'pending'
          ? 'pending'
          : r.source === 'cache' || r.source === 'identity'
            ? 'cache-hit'
            : 'fetched';
      setLookupResult({ ...lookup, result: r, source });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="jim-fx-inspector-panel">
      <h2>FX rate inspector</h2>

      <div className="jim-fx-filters">
        <label>
          <span>Base</span>
          <input
            maxLength={3}
            value={filters.base}
            onChange={(e) => setFilters({ ...filters, base: e.target.value.toUpperCase() })}
          />
        </label>
        <label>
          <span>Quote</span>
          <input
            maxLength={3}
            value={filters.quote}
            onChange={(e) => setFilters({ ...filters, quote: e.target.value.toUpperCase() })}
          />
        </label>
        <label>
          <span>From</span>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
          />
        </label>
        <label>
          <span>To</span>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
          />
        </label>
      </div>

      <table className="jim-fx-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Base</th>
            <th>Quote</th>
            <th>Rate</th>
            <th>Fetched</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="jim-empty-hint">
                No cached rates match these filters.
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={`${r.date}|${r.base}|${r.quote}`}>
                <td>{r.date}</td>
                <td>{r.base}</td>
                <td>{r.quote}</td>
                <td>{r.rate}</td>
                <td>{r.fetched_at}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard?.writeText(String(r.rate))}
                  >
                    Copy
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h3>Manual lookup</h3>
      <div className="jim-fx-lookup">
        <input
          type="number"
          step="0.01"
          value={lookup.amount}
          onChange={(e) => setLookup({ ...lookup, amount: Number(e.target.value) })}
        />
        <input
          maxLength={3}
          value={lookup.from}
          onChange={(e) => setLookup({ ...lookup, from: e.target.value.toUpperCase() })}
        />
        <input
          maxLength={3}
          value={lookup.to}
          onChange={(e) => setLookup({ ...lookup, to: e.target.value.toUpperCase() })}
        />
        <input
          type="date"
          value={lookup.date}
          onChange={(e) => setLookup({ ...lookup, date: e.target.value })}
        />
        <button type="button" onClick={() => void runLookup()} disabled={busy}>
          {busy ? 'Looking up…' : 'Convert'}
        </button>
      </div>
      {lookupResult && (
        <div className="jim-fx-lookup-result">
          {lookupResult.result.kind === 'ok' ? (
            <p>
              {lookupResult.amount} {lookupResult.from} → {lookupResult.result.amount.toFixed(2)}{' '}
              {lookupResult.to}
              {' · rate '}
              {lookupResult.result.rate.toFixed(4)}
              {' · source '}
              <code>{lookupResult.source}</code>
            </p>
          ) : (
            <p className="jim-rate-pending">
              Rate pending — provider unreachable. Source: <code>{lookupResult.source}</code>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
