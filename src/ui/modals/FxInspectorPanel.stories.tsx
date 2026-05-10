import type { Meta, StoryObj } from '@storybook/react-vite';
import { FxInspectorPanel } from './FxInspectorPanel';
import type { FinanceDb } from '@/db/financeDb';
import type { FxConverter, RateResult } from '@/fx/convert';
import type { CachedRate } from '@/fx/cacheTypes';

const cachedRates: CachedRate[] = [
  {
    date: '2026-05-08',
    base: 'USD',
    quote: 'EUR',
    rate: 0.9234,
    fetched_at: '2026-05-08T08:00:00Z',
  },
  {
    date: '2026-05-07',
    base: 'USD',
    quote: 'EUR',
    rate: 0.9251,
    fetched_at: '2026-05-07T08:00:00Z',
  },
  {
    date: '2026-05-06',
    base: 'GBP',
    quote: 'EUR',
    rate: 1.1742,
    fetched_at: '2026-05-06T08:00:00Z',
  },
  {
    date: '2026-05-05',
    base: 'GBP',
    quote: 'EUR',
    rate: 1.1756,
    fetched_at: '2026-05-05T08:00:00Z',
  },
  {
    date: '2026-05-04',
    base: 'CHF',
    quote: 'EUR',
    rate: 1.0289,
    fetched_at: '2026-05-04T08:00:00Z',
  },
];

const fakeDb = {
  all<T>(sql: string, params: readonly unknown[]): T[] {
    let result = cachedRates.slice();
    let pIdx = 0;
    if (sql.includes('base = ?')) {
      const v = String(params[pIdx++]);
      result = result.filter((r) => r.base === v);
    }
    if (sql.includes('quote = ?')) {
      const v = String(params[pIdx++]);
      result = result.filter((r) => r.quote === v);
    }
    if (sql.includes('date >= ?')) {
      const v = String(params[pIdx++]);
      result = result.filter((r) => r.date >= v);
    }
    if (sql.includes('date <= ?')) {
      const v = String(params[pIdx++]);
      result = result.filter((r) => r.date <= v);
    }
    return result as unknown as T[];
  },
} as unknown as FinanceDb;

const fakeConverter = {
  async convert(amount: number, from: string, to: string): Promise<RateResult> {
    if (from === to) return { kind: 'ok', amount, rate: 1, source: 'identity' };
    if (from === 'USD' && to === 'EUR') {
      return { kind: 'ok', amount: amount * 0.9234, rate: 0.9234, source: 'cache' };
    }
    return { kind: 'pending', reason: 'no fixture rate' };
  },
} as unknown as FxConverter;

const meta: Meta<typeof FxInspectorPanel> = {
  title: 'F29 / FxInspectorPanel',
  component: FxInspectorPanel,
  parameters: { layout: 'padded' },
  args: {
    db: fakeDb,
    converter: fakeConverter,
  },
};
export default meta;

type Story = StoryObj<typeof FxInspectorPanel>;

export const Default: Story = {
  name: 'fx-inspector:default',
};
