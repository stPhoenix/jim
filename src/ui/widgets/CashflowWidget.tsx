import { memo } from 'react';
import { TriangleAlert } from 'lucide-react';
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
import { type ChartPalette, withAlpha } from '@/charts/colorPalette';

const BAR_FILL_ALPHA = 0.22;
const BAR_STROKE_WIDTH = 1.5;
import { formatAmount } from '@/format';

const HEIGHT = 280;

const tooltipFormatter =
  (currency: string) =>
  (value: number, name: string): [string, string] => [formatAmount(value, currency), name];

const tooltipStyle = {
  background: chartTheme.tooltipBg,
  border: `1px solid ${chartTheme.tooltipBorder}`,
  borderRadius: 4,
  color: chartTheme.textNormal,
};

const tooltipLabelStyle = { color: chartTheme.textNormal };

export interface CashflowWidgetProps {
  readonly mainCurrency: string;
  readonly palette: ChartPalette;
  readonly buckets: readonly CashflowBucket[];
  readonly ratePending?: boolean;
}

export const CashflowWidget = memo(function CashflowWidget(props: CashflowWidgetProps) {
  if (props.buckets.length === 0) {
    return (
      <article className="jim-chart-card">
        <h3 className="jim-chart-title">Cashflow</h3>
        <p className="jim-empty-hint">No data for selected range.</p>
      </article>
    );
  }
  const fmt = tooltipFormatter(props.mainCurrency);
  const incomeColor = props.palette.colors[props.palette.semantic.income]!;
  const expenseColor = props.palette.colors[props.palette.semantic.expense]!;
  const netStroke = props.palette.colors[props.palette.semantic.net]!;
  return (
    <article className="jim-chart-card" aria-label="Cashflow">
      <h3 className="jim-chart-title">Cashflow</h3>
      <div className="jim-chart-body">
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <ComposedChart data={props.buckets.slice()}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridLine} />
            <XAxis
              dataKey="month"
              stroke={chartTheme.textMuted}
              tick={{ fill: chartTheme.textMuted }}
            />
            <YAxis stroke={chartTheme.textMuted} tick={{ fill: chartTheme.textMuted }} />
            <Tooltip formatter={fmt} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} />
            <Legend wrapperStyle={{ color: chartTheme.textMuted }} />
            <Bar
              dataKey="income"
              name="Income"
              fill={withAlpha(incomeColor, BAR_FILL_ALPHA)}
              stroke={incomeColor}
              strokeWidth={BAR_STROKE_WIDTH}
            />
            <Bar
              dataKey="expense"
              name="Expense"
              fill={withAlpha(expenseColor, BAR_FILL_ALPHA)}
              stroke={expenseColor}
              strokeWidth={BAR_STROKE_WIDTH}
            />
            <Line dataKey="net" name="Net" stroke={netStroke} dot={false} strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {props.ratePending && (
        <p className="jim-chart-footnote" role="status">
          <TriangleAlert size={12} aria-hidden /> FX rates pending — totals approximate
        </p>
      )}
    </article>
  );
});
