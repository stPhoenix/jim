import { Hourglass, TrendingDown, TrendingUp } from 'lucide-react';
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
  if (props.loading) {
    return <BalanceSkeleton />;
  }

  const positive = props.delta !== null && props.delta.absolute >= 0;
  const ArrowIcon = positive ? TrendingUp : TrendingDown;

  return (
    <article className="jim-balance-widget" aria-label="Balance">
      <header className="jim-balance-header">
        <span className="jim-balance-label">Total balance</span>
        {props.aggregateRatePending && (
          <span className="jim-balance-pending" aria-label="FX rate pending">
            <Hourglass size={12} aria-hidden /> FX pending
          </span>
        )}
      </header>
      <p className="jim-balance-amount">
        {formatAmount(props.aggregateBalance, props.mainCurrency)}
      </p>
      {props.delta && (
        <p
          className={`jim-balance-delta ${positive ? 'jim-up' : 'jim-down'}`}
          aria-label={`Change ${positive ? 'up' : 'down'} ${formatAmount(props.delta.absolute, props.mainCurrency)}`}
        >
          <ArrowIcon size={12} aria-hidden />
          <span>
            {positive ? '+' : ''}
            {formatAmount(props.delta.absolute, props.mainCurrency)}
          </span>
          {props.delta.percent !== null && (
            <span className="jim-balance-delta-pct">
              ({props.delta.percent >= 0 ? '+' : ''}
              {props.delta.percent.toFixed(1)} %)
            </span>
          )}
        </p>
      )}
      {props.accounts.length > 0 && (
        <ul className="jim-balance-accounts" aria-label="Per-account balances">
          {props.accounts.map((a) => {
            const entry = props.perAccountBalance.get(a.id);
            const balance = entry?.balance ?? 0;
            const pending = entry?.ratePending ?? false;
            const negative = balance < 0;
            return (
              <li key={a.id} className="jim-balance-account-row">
                <span className="jim-balance-account-name">{a.name}</span>
                <span
                  className={`jim-balance-account-amount jim-cell-num ${negative ? 'jim-down' : ''}`}
                >
                  {pending && <Hourglass size={11} aria-hidden />}
                  {formatAmount(balance, props.mainCurrency)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

function BalanceSkeleton() {
  return (
    <div
      className="jim-balance-widget jim-balance-skeleton-card"
      role="status"
      aria-busy="true"
      aria-label="Computing balance"
    >
      <span className="jim-skeleton jim-skeleton--w-96 jim-skeleton--h-12" />
      <span className="jim-skeleton jim-skeleton--w-180 jim-skeleton--h-28 jim-skeleton--mt-1" />
      <span className="jim-skeleton jim-skeleton--w-120 jim-skeleton--h-12" />
      <span className="jim-skeleton jim-skeleton--w-full jim-skeleton--h-12 jim-skeleton--mt-3" />
      <span className="jim-skeleton jim-skeleton--w-full jim-skeleton--h-12" />
      <span className="jim-skeleton jim-skeleton--w-full jim-skeleton--h-12" />
    </div>
  );
}
