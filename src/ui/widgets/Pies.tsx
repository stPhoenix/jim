import { memo } from 'react';
import { TriangleAlert } from 'lucide-react';
import { PieChart } from 'recharts/es6/chart/PieChart';
import { Pie } from 'recharts/es6/polar/Pie';
import { Cell } from 'recharts/es6/component/Cell';
import { Tooltip } from 'recharts/es6/component/Tooltip';
import { Legend } from 'recharts/es6/component/Legend';
import { ResponsiveContainer } from 'recharts/es6/component/ResponsiveContainer';
import type { PieSlice } from '@/charts/pieData';
import { chartTheme, colorForCategory } from '@/charts/chartTheme';
import { formatAmount } from '@/format';
import { useFinanceFilterStore } from '@/state/financeFilterStore';

const ROOT_HEIGHT = 240;

const tooltipFormatter =
  (currency: string) =>
  (value: number, name: string): [string, string] => [formatAmount(value, currency), name];

const tooltipStyle = {
  background: chartTheme.tooltipBg,
  border: `1px solid ${chartTheme.tooltipBorder}`,
  borderRadius: 4,
  color: chartTheme.textNormal,
};

export interface PiesProps {
  readonly mainCurrency: string;
  readonly expenseVsIncome: readonly PieSlice[];
  readonly expenseByCategory: readonly PieSlice[];
  readonly incomeByCategory: readonly PieSlice[];
  readonly ratePending?: boolean;
}

export const Pies = memo(function Pies(props: PiesProps) {
  const toggleCategory = useFinanceFilterStore((s) => s.toggleCategory);
  const fmt = tooltipFormatter(props.mainCurrency);

  return (
    <div className="jim-pies-row">
      <PieCard
        title="Expense vs income"
        slices={props.expenseVsIncome}
        formatter={fmt}
        colorOf={(slice) => (slice.name === 'Expense' ? chartTheme.danger : chartTheme.success)}
      />
      <PieCard
        title="Expense by category"
        slices={props.expenseByCategory}
        formatter={fmt}
        colorOf={(slice) => colorForCategory(slice.name)}
        onSliceClick={(slice) => toggleCategory(slice.name)}
      />
      <PieCard
        title="Income by category"
        slices={props.incomeByCategory}
        formatter={fmt}
        colorOf={(slice) => colorForCategory(slice.name)}
        onSliceClick={(slice) => toggleCategory(slice.name)}
      />
      {props.ratePending && (
        <p className="jim-chart-footnote jim-pies-pending" role="status">
          <TriangleAlert size={12} aria-hidden /> FX rates pending — totals approximate
        </p>
      )}
    </div>
  );
});

interface PieCardProps {
  readonly title: string;
  readonly slices: readonly PieSlice[];
  readonly formatter: (value: number, name: string) => [string, string];
  readonly colorOf: (slice: PieSlice) => string;
  readonly onSliceClick?: (slice: PieSlice) => void;
}

function PieCard({ title, slices, formatter, colorOf, onSliceClick }: PieCardProps) {
  return (
    <article className="jim-chart-card jim-pie-card" aria-label={title}>
      <h3 className="jim-chart-title">{title}</h3>
      {slices.length === 0 ? (
        <p className="jim-empty-hint">No data for current filters.</p>
      ) : (
        <div className="jim-chart-body">
          <ResponsiveContainer width="100%" height={ROOT_HEIGHT}>
            <PieChart>
              <Pie
                data={slices.slice()}
                dataKey="value"
                nameKey="name"
                outerRadius={80}
                onClick={(_: unknown, index: number) => {
                  if (onSliceClick) onSliceClick(slices[index]!);
                }}
              >
                {slices.map((s) => (
                  <Cell key={s.name} fill={colorOf(s)} />
                ))}
              </Pie>
              <Tooltip formatter={formatter} contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ color: chartTheme.textMuted, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </article>
  );
}
