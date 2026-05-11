import { memo, useMemo } from 'react';
import { TriangleAlert } from 'lucide-react';
import { PieChart } from 'recharts/es6/chart/PieChart';
import { Pie } from 'recharts/es6/polar/Pie';
import { Cell } from 'recharts/es6/component/Cell';
import { Tooltip } from 'recharts/es6/component/Tooltip';
import { ResponsiveContainer } from 'recharts/es6/component/ResponsiveContainer';
import type { PieSlice } from '@/charts/pieData';
import { chartTheme } from '@/charts/chartTheme';
import { type ChartPalette, colorForCategory, withAlpha } from '@/charts/colorPalette';

const FILL_ALPHA = 0.22;
const STROKE_WIDTH = 1.5;
import { formatAmount } from '@/format';
import { useFinanceFilterStore } from '@/state/financeFilterStore';

const ROOT_HEIGHT = 180;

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
  readonly palette: ChartPalette;
  readonly expenseVsIncome: readonly PieSlice[];
  readonly expenseByCategory: readonly PieSlice[];
  readonly incomeByCategory: readonly PieSlice[];
  readonly ratePending?: boolean;
}

export const Pies = memo(function Pies(props: PiesProps) {
  const toggleCategory = useFinanceFilterStore((s) => s.toggleCategory);
  const toggleDirection = useFinanceFilterStore((s) => s.toggleDirection);
  const fmt = tooltipFormatter(props.mainCurrency);
  const palette = props.palette;

  const expenseColor = palette.colors[palette.semantic.expense]!;
  const incomeColor = palette.colors[palette.semantic.income]!;

  const expenseNames = useMemo(
    () => props.expenseByCategory.map((s) => s.name),
    [props.expenseByCategory],
  );
  const incomeNames = useMemo(
    () => props.incomeByCategory.map((s) => s.name),
    [props.incomeByCategory],
  );

  return (
    <div className="jim-pies-row">
      <PieCard
        title="Expense vs income"
        slices={props.expenseVsIncome}
        currency={props.mainCurrency}
        formatter={fmt}
        colorOf={(slice) => (slice.name === 'Expense' ? expenseColor : incomeColor)}
        onSliceClick={(slice) => toggleDirection(slice.name === 'Expense' ? 'expense' : 'income')}
      />
      <PieCard
        title="Expense by category"
        slices={props.expenseByCategory}
        currency={props.mainCurrency}
        formatter={fmt}
        colorOf={(slice) => colorForCategory(palette, slice.name, expenseNames)}
        onSliceClick={(slice) => toggleCategory(slice.name)}
      />
      <PieCard
        title="Income by category"
        slices={props.incomeByCategory}
        currency={props.mainCurrency}
        formatter={fmt}
        colorOf={(slice) => colorForCategory(palette, slice.name, incomeNames)}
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
  readonly currency: string;
  readonly formatter: (value: number, name: string) => [string, string];
  readonly colorOf: (slice: PieSlice) => string;
  readonly onSliceClick?: (slice: PieSlice) => void;
}

function PieCard({ title, slices, currency, formatter, colorOf, onSliceClick }: PieCardProps) {
  return (
    <article className="jim-chart-card jim-pie-card" aria-label={title}>
      <h3 className="jim-chart-title">{title}</h3>
      {slices.length === 0 ? (
        <p className="jim-empty-hint">No data for current filters.</p>
      ) : (
        <div className="jim-chart-body jim-pie-body">
          <ol className="jim-pie-legend">
            {slices.map((s, i) => {
              const c = colorOf(s);
              return (
                <li key={s.name} className="jim-pie-legend-item">
                  <span className="jim-pie-legend-rank">{i + 1}.</span>
                  <span
                    className="jim-pie-legend-swatch"
                    style={{ background: withAlpha(c, FILL_ALPHA), borderColor: c }}
                    aria-hidden
                  />
                  <span className="jim-pie-legend-name" title={s.name}>
                    {s.name}
                  </span>
                  <span className="jim-pie-legend-value">{formatAmount(s.value, currency)}</span>
                </li>
              );
            })}
          </ol>
          <div className="jim-pie-chart">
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
                  {slices.map((s) => {
                    const c = colorOf(s);
                    return (
                      <Cell
                        key={s.name}
                        fill={withAlpha(c, FILL_ALPHA)}
                        stroke={c}
                        strokeWidth={STROKE_WIDTH}
                      />
                    );
                  })}
                </Pie>
                <Tooltip formatter={formatter} contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </article>
  );
}
