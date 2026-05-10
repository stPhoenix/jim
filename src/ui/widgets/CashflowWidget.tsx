import { memo } from 'react';
import { ComposedChart } from 'recharts/es6/chart/ComposedChart';
import { Bar } from 'recharts/es6/cartesian/Bar';
import { Line } from 'recharts/es6/cartesian/Line';
import { XAxis } from 'recharts/es6/cartesian/XAxis';
import { YAxis } from 'recharts/es6/cartesian/YAxis';
import { CartesianGrid } from 'recharts/es6/cartesian/CartesianGrid';
import { Tooltip } from 'recharts/es6/component/Tooltip';
import { Legend } from 'recharts/es6/component/Legend';
import { ResponsiveContainer } from 'recharts/es6/component/ResponsiveContainer';
import type { CashflowBucket } from '@/charts/cashflowData';
import { chartTheme } from '@/charts/chartTheme';
import { formatAmount } from '@/format';

const HEIGHT = 280;

const tooltipFormatter =
  (currency: string) =>
  (value: number, name: string): [string, string] => [formatAmount(value, currency), name];

export interface CashflowWidgetProps {
  readonly mainCurrency: string;
  readonly buckets: readonly CashflowBucket[];
  readonly ratePending?: boolean;
}

export const CashflowWidget = memo(function CashflowWidget(props: CashflowWidgetProps) {
  if (props.buckets.length === 0) {
    return (
      <article className="jim-cashflow-card">
        <h3 className="jim-cashflow-title">Cashflow</h3>
        <p className="jim-empty-hint">No data for selected range.</p>
      </article>
    );
  }
  const fmt = tooltipFormatter(props.mainCurrency);
  return (
    <article className="jim-cashflow-card">
      <h3 className="jim-cashflow-title">Cashflow</h3>
      <ResponsiveContainer width="100%" height={HEIGHT}>
        <ComposedChart data={props.buckets.slice()}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.textMuted} />
          <XAxis dataKey="month" stroke={chartTheme.textNormal} />
          <YAxis stroke={chartTheme.textNormal} />
          <Tooltip formatter={fmt} contentStyle={{ background: chartTheme.background }} />
          <Legend />
          <Bar dataKey="income" name="Income" fill={chartTheme.success} />
          <Bar dataKey="expense" name="Expense" fill={chartTheme.danger} />
          <Line dataKey="net" name="Net" stroke={chartTheme.accent} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
      {props.ratePending && <p className="jim-rate-pending">⚠ rate pending — some rows excluded</p>}
    </article>
  );
});
