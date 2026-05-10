import { useState } from 'react';
import { formatAmount } from '@/format';

export interface BalanceWidgetAccount {
  readonly id: string;
  readonly name: string;
}

export interface BalanceWidgetProps {
  readonly mainCurrency: string;
  readonly accounts: readonly BalanceWidgetAccount[];
  readonly aggregateBalance: number;
  readonly aggregateRatePending: boolean;
  readonly perAccountBalance: ReadonlyMap<string, { balance: number; ratePending: boolean }>;
  readonly delta: { absolute: number; percent: number | null } | null;
  readonly loading?: boolean;
}

export function BalanceWidget(props: BalanceWidgetProps) {
  const [mode, setMode] = useState<'aggregate' | 'per-account'>('aggregate');
  const [accountId, setAccountId] = useState<string>(props.accounts[0]?.id ?? '');

  if (props.loading) {
    return (
      <div className="jim-balance-widget jim-balance-skeleton" role="status" aria-busy="true">
        Computing balance…
      </div>
    );
  }

  let displayBalance = props.aggregateBalance;
  let pending = props.aggregateRatePending;
  if (mode === 'per-account' && accountId) {
    const entry = props.perAccountBalance.get(accountId);
    if (entry) {
      displayBalance = entry.balance;
      pending = entry.ratePending;
    }
  }

  return (
    <article className="jim-balance-widget">
      <header className="jim-balance-header">
        <select
          aria-label="Balance mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as 'aggregate' | 'per-account')}
        >
          <option value="aggregate">All accounts</option>
          <option value="per-account">Per account</option>
        </select>
        {mode === 'per-account' && (
          <select
            aria-label="Account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {props.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
      </header>
      <p className="jim-balance-amount">{formatAmount(displayBalance, props.mainCurrency)}</p>
      {props.delta && mode === 'per-account' && (
        <p className={`jim-balance-delta ${props.delta.absolute >= 0 ? 'jim-up' : 'jim-down'}`}>
          {props.delta.absolute >= 0 ? '+' : ''}
          {formatAmount(props.delta.absolute, props.mainCurrency)}
          {props.delta.percent !== null &&
            ` (${props.delta.percent >= 0 ? '+' : ''}${props.delta.percent.toFixed(1)} %)`}
        </p>
      )}
      {pending && <p className="jim-rate-pending">⚠ rate pending</p>}
    </article>
  );
}
