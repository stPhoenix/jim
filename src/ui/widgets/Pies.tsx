import { memo } from 'react';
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
        <div className="jim-rate-pending jim-pies-pending">⚠ rate pending — some rows excluded</div>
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
    <article className="jim-pie-card">
      <h3 className="jim-pie-title">{title}</h3>
      {slices.length === 0 ? (
        <p className="jim-empty-hint">No data for current filters.</p>
      ) : (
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
            <Tooltip formatter={formatter} contentStyle={{ background: chartTheme.background }} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </article>
  );
}
